export interface SnesState {
  pc: number;
  a: number;
  x: number;
  y: number;
  sp: number;
  dp: number;
  db: number;
  pb: number;
  flags: number;
  e: boolean;
  halted: boolean;
  cycle: number;
}

export interface SnesTrace {
  pc: number;
  opcode: number;
  cycles: number;
}

const CARRY = 0x01;
const ZERO = 0x02;
const IRQ = 0x04;
const DECIMAL = 0x08;
const INDEX = 0x10;
const MEMORY = 0x20;
const OVERFLOW = 0x40;
const NEGATIVE = 0x80;

export class SnesCore {
  rom: Uint8Array;
  ram = new Uint8Array(0x20000);
  vram = new Uint8Array(0x10000);
  cgram = new Uint8Array(512);
  oam = new Uint8Array(544);
  io = new Uint8Array(256);
  state: SnesState = {
    pc: 0x8000,
    a: 0,
    x: 0,
    y: 0,
    sp: 0x1ff,
    dp: 0,
    db: 0,
    pb: 0,
    flags: MEMORY | INDEX | IRQ,
    e: true,
    halted: false,
    cycle: 0,
  };
  lastTrace: SnesTrace = { pc: 0, opcode: 0, cycles: 0 };

  constructor(rom: Uint8Array) {
    this.rom = rom;
    this.reset();
  }

  reset() {
    this.ram.fill(0);
    this.vram.fill(0);
    this.cgram.fill(0);
    this.oam.fill(0);
    this.io.fill(0);
    const vector = 0x7ffc;
    const pc = this.rom.length >= vector + 2
      ? this.rom[vector] | (this.rom[vector + 1] << 8)
      : 0x8000;
    this.state = {
      pc,
      a: 0,
      x: 0,
      y: 0,
      sp: 0x1ff,
      dp: 0,
      db: 0,
      pb: 0,
      flags: MEMORY | INDEX | IRQ,
      e: true,
      halted: false,
      cycle: 0,
    };
  }

  private readRom(bank: number, address: number) {
    const offset = (bank & 0x7f) * 0x8000 + (address - 0x8000);
    return this.rom[offset % this.rom.length] ?? 0;
  }

  read8(bank: number, address: number) {
    const full = ((bank & 0xff) << 16) | (address & 0xffff);
    if (full >= 0x7e0000 && full <= 0x7fffff) {
      return this.ram[full - 0x7e0000];
    }
    if (bank === 0x7e || bank === 0x7f) {
      return this.ram[(bank - 0x7e) * 0x10000 + address];
    }
    if ((bank & 0x7f) < 0x40 && address >= 0x0000 && address < 0x2000) {
      return this.ram[address & 0x1fff];
    }
    if (address >= 0x8000) {
      return this.readRom(bank, address);
    }
    if (address >= 0x2100 && address < 0x2200) {
      return this.io[address - 0x2100];
    }
    return 0;
  }

  write8(bank: number, address: number, value: number) {
    const full = ((bank & 0xff) << 16) | (address & 0xffff);
    value &= 0xff;
    if (full >= 0x7e0000 && full <= 0x7fffff) {
      this.ram[full - 0x7e0000] = value;
      return;
    }
    if (bank === 0x7e || bank === 0x7f) {
      this.ram[(bank - 0x7e) * 0x10000 + address] = value;
      return;
    }
    if ((bank & 0x7f) < 0x40 && address >= 0x0000 && address < 0x2000) {
      this.ram[address & 0x1fff] = value;
      return;
    }
    if (address >= 0x2100 && address < 0x2200) {
      this.io[address - 0x2100] = value;
    }
  }

  read16(bank: number, address: number) {
    return this.read8(bank, address) | (this.read8(bank, address + 1) << 8);
  }

  write16(bank: number, address: number, value: number) {
    this.write8(bank, address, value & 0xff);
    this.write8(bank, address + 1, value >>> 8);
  }

  private fetch() {
    const value = this.read8(this.state.pb, this.state.pc);
    this.state.pc = (this.state.pc + 1) & 0xffff;
    return value;
  }

  private fetch16() {
    const low = this.fetch();
    return low | (this.fetch() << 8);
  }

  private fetch24() {
    const low = this.fetch();
    const high = this.fetch();
    return low | (high << 8) | (this.fetch() << 16);
  }

  private readFull(full: number) {
    return this.read8(full >>> 16, full & 0xffff);
  }

  private writeFull(full: number, value: number) {
    this.write8(full >>> 16, full & 0xffff, value);
  }

  private memory8() {
    return (this.state.flags & MEMORY) !== 0;
  }

  private index8() {
    return (this.state.flags & INDEX) !== 0;
  }

  private setZN(value: number, width16: boolean) {
    const mask = width16 ? 0xffff : 0xff;
    value &= mask;
    this.state.flags &= ~(ZERO | NEGATIVE);
    if (value === 0) this.state.flags |= ZERO;
    if (width16 ? (value & 0x8000) !== 0 : (value & 0x80) !== 0) this.state.flags |= NEGATIVE;
  }

  private push(value: number) {
    this.write8(0, this.state.sp, value & 0xff);
    this.state.sp = (this.state.sp - 1) & 0xffff;
  }

  private pop() {
    this.state.sp = (this.state.sp + 1) & 0xffff;
    return this.read8(0, this.state.sp);
  }

  private push16(value: number) {
    this.push(value >>> 8);
    this.push(value);
  }

  private adc(value: number) {
    const width16 = !this.memory8();
    const mask = width16 ? 0xffff : 0xff;
    const decimal = (this.state.flags & DECIMAL) !== 0;
    if (decimal) {
      let result = (this.state.a & 0xf) + (value & 0xf) + ((this.state.flags & CARRY) ? 1 : 0);
      if (result >= 10) result = (result - 10) & 0xf | 0x10;
      let high = ((this.state.a >> 4) & 0xf) + ((value >> 4) & 0xf) + (result >= 0x10 ? 1 : 0);
      if (high >= 10) high = (high - 10) & 0xf | 0x10;
      const carry = high >= 16;
      this.state.a = ((high & 0xf) << 4) | (result & 0xf);
      this.state.flags &= ~(CARRY | OVERFLOW);
      if (carry) this.state.flags |= CARRY;
    } else {
      const a = this.state.a;
      const sum = a + value + ((this.state.flags & CARRY) ? 1 : 0);
      this.state.a = sum & mask;
      this.state.flags &= ~(CARRY | OVERFLOW);
      if (sum > mask) this.state.flags |= CARRY;
      if ((((a ^ sum) & (value ^ sum) & (width16 ? 0x8000 : 0x80)) !== 0)) this.state.flags |= OVERFLOW;
    }
    this.setZN(this.state.a, width16);
  }

  private sbc(value: number) {
    const width16 = !this.memory8();
    const mask = width16 ? 0xffff : 0xff;
    const a = this.state.a;
    const diff = a - value - ((this.state.flags & CARRY) ? 0 : 1);
    this.state.a = diff & mask;
    this.state.flags &= ~(CARRY | OVERFLOW);
    if (diff >= 0) this.state.flags |= CARRY;
    if ((((a ^ diff) & (a ^ value) & (width16 ? 0x8000 : 0x80)) !== 0)) this.state.flags |= OVERFLOW;
    this.setZN(this.state.a, width16);
  }

  private cmp(value: number, width16: boolean) {
    const reg = this.state.a;
    const diff = reg - value;
    this.state.flags &= ~(CARRY | ZERO | NEGATIVE);
    if (diff >= 0) this.state.flags |= CARRY;
    if ((diff & (width16 ? 0xffff : 0xff)) === 0) this.state.flags |= ZERO;
    if (width16 ? (diff & 0x8000) !== 0 : (diff & 0x80) !== 0) this.state.flags |= NEGATIVE;
  }

  private branch(condition: boolean) {
    const offset = this.fetch();
    if (condition) {
      const signed = offset & 0x80 ? offset - 0x100 : offset;
      this.state.pc = (this.state.pc + signed) & 0xffff;
    }
  }

  private absoluteAddress() {
    return (this.state.db << 16) | this.fetch16();
  }

  private dpAddress() {
    return (this.state.dp + this.fetch()) & 0xffff;
  }

  step() {
    if (this.state.halted) return 1;
    const pc = this.state.pc;
    const opcode = this.fetch();
    let cycles = 2;
    const width16 = !this.memory8();
    const xWidth16 = !this.index8();

    switch (opcode) {
      case 0x00: {
        this.state.halted = true;
        break;
      }
      case 0x08: this.push(this.state.flags); break;
      case 0x0a: {
        const carry = (this.state.a & 1) !== 0;
        this.state.a = (this.state.a >>> 1) & (width16 ? 0xffff : 0xff);
        this.state.flags &= ~(CARRY);
        if (carry) this.state.flags |= CARRY;
        this.setZN(this.state.a, width16);
        break;
      }
      case 0x18: this.state.flags &= ~CARRY; break;
      case 0x28: {
        const value = this.pop();
        this.state.flags = value;
        break;
      }
      case 0x38: this.state.flags |= CARRY; break;
      case 0x40: {
        this.state.flags = this.pop();
        const low = this.pop();
        const high = this.pop();
        this.state.pc = low | (high << 8);
        this.state.pb = this.pop();
        break;
      }
      case 0x48:
        if (width16) this.push(this.state.a >>> 8);
        this.push(this.state.a);
        break;
      case 0x4c: this.state.pc = this.fetch16(); this.state.pb = this.state.db; break;
      case 0x58: this.state.flags &= ~IRQ; break;
      case 0x60: this.state.pc = this.pop() | (this.pop() << 8); break;
      case 0x68: this.state.a = this.pop(); if (width16) this.state.a |= this.pop() << 8; break;
      case 0x6b: {
        const low = this.pop();
        const high = this.pop();
        const bank = this.pop();
        this.state.pc = low | (high << 8);
        this.state.pb = bank;
        break;
      }
      case 0x78: this.state.flags |= IRQ; break;
      case 0x7a: this.state.y = this.pop(); if (xWidth16) this.state.y |= this.pop() << 8; break;
      case 0x7b: this.state.db = this.pop(); break;
      case 0x7d: this.state.a = this.state.x; this.setZN(this.state.a, width16); break;
      case 0x7e: this.state.y = this.pop(); if (xWidth16) this.state.y |= this.pop() << 8; break;
      case 0x8a: this.state.a = this.state.x; this.setZN(this.state.a, width16); break;
      case 0x98: this.state.a = this.state.y; this.setZN(this.state.a, width16); break;
      case 0xa8: this.state.y = this.state.a; this.setZN(this.state.y, xWidth16); break;
      case 0xaa: this.state.x = this.state.a; this.setZN(this.state.x, xWidth16); break;
      case 0x9a: this.state.sp = this.state.x & 0xffff; break;
      case 0x9b: this.state.x = this.state.sp & (xWidth16 ? 0xffff : 0xff); break;
      case 0xba: this.state.x = this.state.sp & (xWidth16 ? 0xffff : 0xff); break;
      case 0xbb: this.state.y = this.state.x; this.setZN(this.state.y, xWidth16); break;
      case 0xea: break;
      case 0xf8: this.state.flags |= DECIMAL; break;
      case 0xd8: this.state.flags &= ~DECIMAL; break;
      case 0xfb: {
        const emulation = this.state.e;
        this.state.e = (this.state.flags & CARRY) !== 0;
        if (!emulation) this.state.flags |= CARRY;
        break;
      }
      case 0xe2:
      case 0xc2: {
        const mask = this.fetch();
        if (opcode === 0xe2) this.state.flags |= mask;
        else this.state.flags &= ~mask;
        if (this.state.e) {
          this.state.flags |= MEMORY | INDEX;
        }
        break;
      }
      case 0x20: {
        const target = this.fetch16();
        this.push16(this.state.pc);
        this.state.pc = target;
        cycles = 6;
        break;
      }
      case 0x22: {
        const full = this.fetch24();
        this.push(this.state.pb);
        this.push16(this.state.pc);
        this.state.pc = full & 0xffff;
        this.state.pb = full >>> 16;
        break;
      }
      case 0x10: this.branch((this.state.flags & NEGATIVE) === 0); break;
      case 0x30: this.branch((this.state.flags & NEGATIVE) !== 0); break;
      case 0x50: this.branch((this.state.flags & OVERFLOW) === 0); break;
      case 0x70: this.branch((this.state.flags & OVERFLOW) !== 0); break;
      case 0x90: this.branch((this.state.flags & CARRY) === 0); break;
      case 0xb0: this.branch((this.state.flags & CARRY) !== 0); break;
      case 0xd0: this.branch((this.state.flags & ZERO) === 0); break;
      case 0xf0: this.branch((this.state.flags & ZERO) !== 0); break;
      case 0x80: this.branch(true); break;
      case 0xa9: {
        this.state.a = this.fetch();
        if (width16) this.state.a |= this.fetch() << 8;
        this.setZN(this.state.a, width16);
        break;
      }
      case 0xa5: {
        const address = this.dpAddress();
        this.state.a = this.read8(0, address);
        if (width16) this.state.a |= this.read8(0, address + 1) << 8;
        this.setZN(this.state.a, width16);
        break;
      }
      case 0xad: {
        const address = this.absoluteAddress();
        this.state.a = this.readFull(address);
        if (width16) this.state.a |= this.readFull(address + 1) << 8;
        this.setZN(this.state.a, width16);
        break;
      }
      case 0xa2: {
        this.state.x = this.fetch();
        if (xWidth16) this.state.x |= this.fetch() << 8;
        this.setZN(this.state.x, xWidth16);
        break;
      }
      case 0xa0: {
        this.state.y = this.fetch();
        if (xWidth16) this.state.y |= this.fetch() << 8;
        this.setZN(this.state.y, xWidth16);
        break;
      }
      case 0xa6: {
        const address = this.dpAddress();
        this.state.x = this.read8(0, address);
        if (xWidth16) this.state.x |= this.read8(0, address + 1) << 8;
        this.setZN(this.state.x, xWidth16);
        break;
      }
      case 0xae: {
        const address = this.absoluteAddress();
        this.state.x = this.readFull(address);
        if (xWidth16) this.state.x |= this.readFull(address + 1) << 8;
        this.setZN(this.state.x, xWidth16);
        break;
      }
      case 0xa4: {
        const address = this.dpAddress();
        this.state.y = this.read8(0, address);
        if (xWidth16) this.state.y |= this.read8(0, address + 1) << 8;
        this.setZN(this.state.y, xWidth16);
        break;
      }
      case 0xac: {
        const address = this.absoluteAddress();
        this.state.y = this.readFull(address);
        if (xWidth16) this.state.y |= this.readFull(address + 1) << 8;
        this.setZN(this.state.y, xWidth16);
        break;
      }
      case 0x85: this.writeFull(this.dpAddress(), this.state.a); if (width16) this.writeFull(this.dpAddress() + 1, this.state.a >>> 8); break;
      case 0x8d: {
        const address = this.absoluteAddress();
        this.writeFull(address, this.state.a);
        if (width16) this.writeFull(address + 1, this.state.a >>> 8);
        break;
      }
      case 0x95: {
        const address = this.dpAddress() + this.state.x;
        this.writeFull(address, this.state.a);
        if (width16) this.writeFull(address + 1, this.state.a >>> 8);
        break;
      }
      case 0x9d: {
        const address = (this.state.db << 16) | ((this.fetch16() + this.state.x) & 0xffff);
        this.writeFull(address, this.state.a);
        if (width16) this.writeFull(address + 1, this.state.a >>> 8);
        break;
      }
      case 0x86: {
        const address = this.dpAddress();
        this.writeFull(address, this.state.x);
        if (xWidth16) this.writeFull(address + 1, this.state.x >>> 8);
        break;
      }
      case 0x8e: {
        const address = this.absoluteAddress();
        this.writeFull(address, this.state.x);
        if (xWidth16) this.writeFull(address + 1, this.state.x >>> 8);
        break;
      }
      case 0x84: {
        const address = this.dpAddress();
        this.writeFull(address, this.state.y);
        if (xWidth16) this.writeFull(address + 1, this.state.y >>> 8);
        break;
      }
      case 0x8c: {
        const address = this.absoluteAddress();
        this.writeFull(address, this.state.y);
        if (xWidth16) this.writeFull(address + 1, this.state.y >>> 8);
        break;
      }
      case 0x64: this.writeFull(this.dpAddress(), 0); break;
      case 0x74: this.writeFull(this.dpAddress() + this.state.x, 0); break;
      case 0x9c: {
        const address = this.absoluteAddress();
        this.writeFull(address, 0);
        break;
      }
      case 0x69: this.adc(this.fetch() | (width16 ? this.fetch() << 8 : 0)); break;
      case 0x65: this.adc(this.readFull(this.dpAddress()) | (width16 ? this.readFull(this.dpAddress() + 1) << 8 : 0)); break;
      case 0x6d: this.adc(this.readFull(this.absoluteAddress()) | (width16 ? this.readFull(this.absoluteAddress() + 1) << 8 : 0)); break;
      case 0xe9: this.sbc(this.fetch() | (width16 ? this.fetch() << 8 : 0)); break;
      case 0xe5: this.sbc(this.readFull(this.dpAddress()) | (width16 ? this.readFull(this.dpAddress() + 1) << 8 : 0)); break;
      case 0xed: this.sbc(this.readFull(this.absoluteAddress()) | (width16 ? this.readFull(this.absoluteAddress() + 1) << 8 : 0)); break;
      case 0x29: {
        const value = this.fetch() | (width16 ? this.fetch() << 8 : 0);
        this.state.a &= value;
        this.setZN(this.state.a, width16);
        break;
      }
      case 0x25: {
        const address = this.dpAddress();
        const value = this.readFull(address) | (width16 ? this.readFull(address + 1) << 8 : 0);
        this.state.a &= value;
        this.setZN(this.state.a, width16);
        break;
      }
      case 0x2d: {
        const address = this.absoluteAddress();
        const value = this.readFull(address) | (width16 ? this.readFull(address + 1) << 8 : 0);
        this.state.a &= value;
        this.setZN(this.state.a, width16);
        break;
      }
      case 0x09: {
        const value = this.fetch() | (width16 ? this.fetch() << 8 : 0);
        this.state.a |= value;
        this.setZN(this.state.a, width16);
        break;
      }
      case 0x49: {
        const value = this.fetch() | (width16 ? this.fetch() << 8 : 0);
        this.state.a ^= value;
        this.setZN(this.state.a, width16);
        break;
      }
      case 0xc9: this.cmp(this.fetch() | (width16 ? this.fetch() << 8 : 0), width16); break;
      case 0xc5: this.cmp(this.readFull(this.dpAddress()) | (width16 ? this.readFull(this.dpAddress() + 1) << 8 : 0), width16); break;
      case 0xcd: this.cmp(this.readFull(this.absoluteAddress()) | (width16 ? this.readFull(this.absoluteAddress() + 1) << 8 : 0), width16); break;
      case 0xe0: {
        const value = this.fetch() | (xWidth16 ? this.fetch() << 8 : 0);
        const diff = this.state.x - value;
        this.state.flags &= ~(CARRY | ZERO | NEGATIVE);
        if (diff >= 0) this.state.flags |= CARRY;
        if ((diff & (xWidth16 ? 0xffff : 0xff)) === 0) this.state.flags |= ZERO;
        break;
      }
      case 0xec: {
        const address = this.absoluteAddress();
        const value = this.readFull(address) | (xWidth16 ? this.readFull(address + 1) << 8 : 0);
        const diff = this.state.x - value;
        this.state.flags &= ~(CARRY | ZERO | NEGATIVE);
        if (diff >= 0) this.state.flags |= CARRY;
        if ((diff & (xWidth16 ? 0xffff : 0xff)) === 0) this.state.flags |= ZERO;
        break;
      }
      case 0xc0: {
        const value = this.fetch() | (xWidth16 ? this.fetch() << 8 : 0);
        const diff = this.state.y - value;
        this.state.flags &= ~(CARRY | ZERO | NEGATIVE);
        if (diff >= 0) this.state.flags |= CARRY;
        if ((diff & (xWidth16 ? 0xffff : 0xff)) === 0) this.state.flags |= ZERO;
        break;
      }
      case 0xcc: {
        const address = this.absoluteAddress();
        const value = this.readFull(address) | (xWidth16 ? this.readFull(address + 1) << 8 : 0);
        const diff = this.state.y - value;
        this.state.flags &= ~(CARRY | ZERO | NEGATIVE);
        if (diff >= 0) this.state.flags |= CARRY;
        if ((diff & (xWidth16 ? 0xffff : 0xff)) === 0) this.state.flags |= ZERO;
        break;
      }
      case 0xca: this.state.x = (this.state.x - 1) & (xWidth16 ? 0xffff : 0xff); this.setZN(this.state.x, xWidth16); break;
      case 0x88: this.state.y = (this.state.y - 1) & (xWidth16 ? 0xffff : 0xff); this.setZN(this.state.y, xWidth16); break;
      case 0xe8: this.state.x = (this.state.x + 1) & (xWidth16 ? 0xffff : 0xff); this.setZN(this.state.x, xWidth16); break;
      case 0xc8: this.state.y = (this.state.y + 1) & (xWidth16 ? 0xffff : 0xff); this.setZN(this.state.y, xWidth16); break;
      case 0xda: this.push(this.state.x & 0xff); if (xWidth16) this.push(this.state.x >>> 8); break;
      case 0x5a: this.push(this.state.y & 0xff); if (xWidth16) this.push(this.state.y >>> 8); break;
      case 0xfa: this.state.x = this.pop(); if (xWidth16) this.state.x |= this.pop() << 8; break;
      case 0x7a: this.state.y = this.pop(); if (xWidth16) this.state.y |= this.pop() << 8; break;
      default:
        this.state.halted = true;
        cycles = 1;
        break;
    }

    this.state.cycle += cycles;
    this.lastTrace = { pc, opcode, cycles };
    return cycles;
  }

  runCycles(cycles: number) {
    let remaining = cycles;
    let steps = 0;
    while (remaining > 0 && !this.state.halted && steps < 100000) {
      remaining -= this.step();
      steps++;
    }
  }

  getStatus() {
    return {
      running: !this.state.halted,
      pc: this.state.pc,
      pb: this.state.pb,
      a: this.state.a,
      x: this.state.x,
      y: this.state.y,
      sp: this.state.sp,
      dp: this.state.dp,
      flags: this.state.flags,
      e: this.state.e,
      ramStatus: this.read8(0x7e, 0x0000),
      lastOpcode: this.lastTrace.opcode,
    };
  }

  render(context: CanvasRenderingContext2D) {
    context.fillStyle = '#08111f';
    context.fillRect(0, 0, 256, 224);

    const status = this.read8(0x7e, 0x0000);
    const inidisp = this.io[0];
    context.fillStyle = status === 0 ? '#1d4ed8' : '#16a34a';
    context.fillRect(16, 16, 224, 192);

    context.fillStyle = '#e2e8f0';
    context.font = '12px monospace';
    context.fillText(status ? 'TEST ROM: PASS' : 'TEST ROM: RUNNING', 28, 40);
    context.fillText(`INIDISP $${inidisp.toString(16).padStart(2, '0')}`, 28, 56);
    context.fillText(`PC $${this.state.pb.toString(16).padStart(2, '0')}:${this.state.pc.toString(16).padStart(4, '0')}`, 28, 72);

    context.strokeStyle = '#60a5fa';
    context.lineWidth = 2;
    context.strokeRect(15, 15, 226, 194);
  }
}
