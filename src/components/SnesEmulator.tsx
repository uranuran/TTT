'use client';

import { useEffect, useRef, useState } from 'react';
import { SnesCore } from '@/emulator/snesCore';
import { createTestRom } from '@/emulator/testRom';

export default function SnesEmulator() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const coreRef = useRef<SnesCore | null>(null);
  const animationRef = useRef<number>(0);
  const [running, setRunning] = useState(true);
  const [status, setStatus] = useState({
    pc: 0x8000,
    pb: 0,
    a: 0,
    x: 0,
    y: 0,
    sp: 0x1ff,
    dp: 0,
    flags: 0,
    e: true,
    ramStatus: 0,
  });

  useEffect(() => {
    coreRef.current = new SnesCore(createTestRom());
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;

    let last = performance.now();
    const frame = (now: number) => {
      const core = coreRef.current;
      if (core) {
        if (running) {
          const elapsed = Math.min(now - last, 50);
          core.runCycles(Math.floor(elapsed * 3579));
        }
        core.render(context);
        if (Math.floor(now / 100) !== Math.floor(last / 100)) {
          setStatus(core.getStatus());
        }
      }
      last = now;
      animationRef.current = requestAnimationFrame(frame);
    };
    animationRef.current = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(animationRef.current);
  }, [running]);

  const reset = () => {
    coreRef.current?.reset();
  };

  const loadRom = async (file: File) => {
    const buffer = await file.arrayBuffer();
    coreRef.current = new SnesCore(new Uint8Array(buffer));
  };

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8">
      <div className="mx-auto max-w-5xl">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.3em] text-blue-400">Experimental core</p>
            <h1 className="mt-1 text-3xl font-black">SNES Emulator</h1>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setRunning((value) => !value)} className="rounded-md bg-blue-600 px-4 py-2 font-bold hover:bg-blue-500">
              {running ? 'Pause' : 'Run'}
            </button>
            <button onClick={reset} className="rounded-md border border-slate-700 px-4 py-2 font-bold hover:bg-slate-800">
              Reset
            </button>
          </div>
        </header>

        <div className="grid gap-6 md:grid-cols-[256px_1fr]">
          <canvas
            ref={canvasRef}
            width={256}
            height={224}
            className="mx-auto w-full max-w-[256px] border-4 border-slate-800 bg-black image-render-pixelated"
            style={{ imageRendering: 'pixelated' }}
          />

          <section className="rounded-lg border border-slate-800 bg-slate-900 p-4">
            <h2 className="mb-3 font-bold text-slate-300">CPU Debug</h2>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-2 font-mono text-sm">
              <div><dt className="text-slate-500">PC</dt><dd>${status.pb.toString(16).padStart(2, '0')}:{status.pc.toString(16).padStart(4, '0')}</dd></div>
              <div><dt className="text-slate-500">A</dt><dd>${status.a.toString(16).padStart(4, '0')}</dd></div>
              <div><dt className="text-slate-500">X</dt><dd>${status.x.toString(16).padStart(4, '0')}</dd></div>
              <div><dt className="text-slate-500">Y</dt><dd>${status.y.toString(16).padStart(4, '0')}</dd></div>
              <div><dt className="text-slate-500">SP</dt><dd>${status.sp.toString(16).padStart(4, '0')}</dd></div>
              <div><dt className="text-slate-500">DP</dt><dd>${status.dp.toString(16).padStart(4, '0')}</dd></div>
              <div><dt className="text-slate-500">Flags</dt><dd>${status.flags.toString(16).padStart(2, '0')}</dd></div>
              <div><dt className="text-slate-500">Mode</dt><dd>{status.e ? 'Emulation' : 'Native'}</dd></div>
            </dl>

            <label className="mt-5 block rounded-md border border-dashed border-slate-700 p-3 text-sm hover:border-blue-500">
              <span className="block font-bold">Load a LoROM .sfc/.smc</span>
              <input
                type="file"
                accept=".sfc,.smc,.rom"
                className="mt-2 w-full text-xs text-slate-400"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void loadRom(file);
                }}
              />
            </label>

            <p className="mt-4 text-xs leading-relaxed text-slate-400">
              Initial stage: 65816 subset, LoROM memory mapping, and PPU register shell.
              SP/Halt: the status panel and test ROM are useful for continuing CPU and PPU work.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
