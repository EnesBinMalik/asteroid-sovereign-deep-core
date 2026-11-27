import { useEffect, useRef, useState } from 'react';
import { EquipmentIcon } from './components/ToolIcons';
import { GameEngine } from './game/GameEngine';
import {
  EQUIPMENT_LIST,
  HudSnapshot,
  SECTORS,
  SectorId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  oxygen: 100,
  pressure: 100,
  selectedTool: 'hammer',
  sectorIndex: 0,
  isZeroG: false,
  isVacuum: false,
  inCombat: false,
  bossHealthRatio: null,
  allSectorsComplete: false,
  phase: 'title',
  audioMuted: false,
  firstPerson: false,
  pointerLocked: false,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new GameEngine(el, setHud);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const activeEquipment =
    EQUIPMENT_LIST.find((e) => e.id === hud.selectedTool) ?? EQUIPMENT_LIST[0];

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#05070b] text-[#f1f5f9]">
      {/* Isolated WebGL Viewport Container */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full"
        aria-label="Anatolia-7 Asteroid Üssü 3B Sahnesi"
      />

      {/* ================================================================= */}
      {/* OPENING SCREEN (Title Vista)                                      */}
      {/* ================================================================= */}
      {hud.phase === 'title' && (
        <div className="absolute inset-0 z-10 flex flex-col justify-end p-8 md:p-16 bg-gradient-to-t from-[#04060b]/90 via-[#04060b]/35 to-transparent pointer-events-none">
          <div className="max-w-3xl pointer-events-auto">
            <p className="font-display text-xs md:text-sm font-semibold tracking-[0.22em] text-[#e2b86b] mb-3">
              ENES ÖZTÜRK SUNAR — ANATOLIA-7 ASTEROİD ÜSSÜ
            </p>
            <h1 className="font-display text-4xl md:text-6xl font-bold tracking-tight text-white leading-[1.06] mb-5 [text-wrap:balance]">
              ASTEROID SOVEREIGN: THE DEEP CORE
            </h1>
            <p className="text-base md:text-lg text-[#cbd5e1] leading-relaxed max-w-2xl mb-8">
              Yapay yerçekimi jeneratörlerini onar, maden tünellerindeki sızıntıyı kapat ve otonom kazı makinelerini durdur.
            </p>
            <button
              type="button"
              onClick={() => engineRef.current?.startDockingSequence()}
              className="font-display px-8 py-4 text-sm md:text-base font-bold tracking-[0.14em] text-[#05070b] bg-[#e2b86b] hover:bg-[#f0ca82] active:scale-[0.99] transition-all border border-[#fde68a]/40 cursor-pointer whitespace-nowrap"
            >
              İSTASYONA KENETLEN
            </button>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* ACTIVE IN-GAME HUD (Strictly Top-Left Titanium Frame +            */}
      {/* Bottom-Right Active Equipment Icon + Clean Center Aiming Dot)     */}
      {/* ================================================================= */}
      {hud.phase === 'playing' && (
        <div className="absolute inset-0 z-10 pointer-events-none">
          {/* Top-Left: Slim Titanium-Framed Oksijen Rezervi & Basınç Bütünlüğü */}
          <div className="absolute top-6 left-6 w-64 bg-[#0a0f18]/82 border border-[#64748b]/60 p-3.5 shadow-[0_8px_28px_rgba(0,0,0,0.6)]">
            <div className="space-y-2.5">
              <div>
                <div className="flex items-center justify-between text-xs font-medium text-[#cbd5e1] mb-1">
                  <span>Oksijen Rezervi</span>
                  <span className="tabular-nums text-[#e2e8f0]">
                    %{hud.oxygen}
                  </span>
                </div>
                <div className="h-1.5 w-full bg-[#1e293b] overflow-hidden">
                  <div
                    className="h-full transition-all duration-150"
                    style={{
                      width: `${hud.oxygen}%`,
                      backgroundColor:
                        hud.oxygen < 30 ? '#ef4444' : '#38bdf8',
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-medium text-[#cbd5e1] mb-1">
                  <span>Basınç Bütünlüğü</span>
                  <span className="tabular-nums text-[#e2e8f0]">
                    %{hud.pressure}
                  </span>
                </div>
                <div className="h-1.5 w-full bg-[#1e293b] overflow-hidden">
                  <div
                    className="h-full transition-all duration-150"
                    style={{
                      width: `${hud.pressure}%`,
                      backgroundColor:
                        hud.pressure < 30 ? '#ef4444' : '#d97706',
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Center Clean Reticle (No text, no square brackets) */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center">
            <div className="w-4 h-4 rounded-full border border-white/40 flex items-center justify-center">
              <div className="w-1 h-1 rounded-full bg-[#38bdf8]" />
            </div>
          </div>

          {/* Bottom-Right: Selected Equipment Icon Only */}
          <div className="absolute bottom-6 right-6 flex items-center gap-3.5 bg-[#0a0f18]/82 border border-[#64748b]/60 px-4 py-3 shadow-[0_8px_28px_rgba(0,0,0,0.6)]">
            <EquipmentIcon id={activeEquipment.id} className="w-9 h-9 shrink-0" />
            <span className="text-sm font-medium text-[#e2e8f0] whitespace-nowrap">
              {activeEquipment.name}
            </span>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* PAUSE / SECTOR NAVIGATION OVERLAY (Opened with ESC)               */}
      {/* ================================================================= */}
      {hud.phase === 'paused' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#04060b]/82 p-6">
          <div className="w-full max-w-2xl bg-[#0d131f] border border-[#475569]/60 p-8 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-5 mb-6">
              <div>
                <p className="text-xs font-semibold tracking-[0.16em] text-[#e2b86b] mb-1">
                  ANATOLIA-7 ASTEROİD ÜSSÜ
                </p>
                <h2 className="font-display text-2xl font-bold text-white">
                  Görev Kontrolü — Enes Öztürk
                </h2>
              </div>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleMute()}
                className="px-4 py-2 text-xs font-semibold text-[#e2e8f0] bg-[#1e293b] hover:bg-[#334155] border border-white/10 cursor-pointer whitespace-nowrap"
              >
                {hud.audioMuted ? 'Sesi Aç' : 'Sesi Kapat'}
              </button>
            </div>

            <div className="mb-6">
              <p className="text-xs font-semibold tracking-[0.12em] text-[#94a3b8] mb-3">
                İstasyon Katmanları
              </p>
              <div className="grid grid-cols-1 gap-2">
                {SECTORS.map((s) => {
                  const active = hud.sectorIndex === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        engineRef.current?.teleportToSector(s.id as SectorId);
                        engineRef.current?.resumeGame();
                      }}
                      className={`text-left px-4 py-2.5 border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1e293b] border-[#e2b86b] text-white'
                          : 'bg-[#090e17] border-white/10 text-[#cbd5e1] hover:border-white/30'
                      }`}
                    >
                      <div className="text-sm font-semibold">{s.name}</div>
                      <div className="text-xs text-[#94a3b8]">{s.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs text-[#94a3b8] border-t border-white/10 pt-5 mb-6">
              <div>Hareket / İtici: W A S D</div>
              <div>Ekipman: 1 · 2 · 3 veya Tekerlek</div>
              <div>Yüksel / Alçal: Space · Shift</div>
              <div>Kullan / Ateşle: Sol Tık</div>
              <div>Sıfır Yerçekimi Yatış: Q · E</div>
              <div>Hava Kilidi: F · Kamera: V</div>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => engineRef.current?.restartGame()}
                className="px-5 py-2.5 text-sm font-semibold text-[#cbd5e1] bg-[#1e293b] hover:bg-[#334155] border border-white/10 cursor-pointer whitespace-nowrap"
              >
                Görevi Sıfırla
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.resumeGame()}
                className="font-display px-6 py-2.5 text-sm font-bold tracking-wider text-[#05070b] bg-[#e2b86b] hover:bg-[#f0ca82] cursor-pointer whitespace-nowrap"
              >
                GÖREVE DEVAM ET
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* VICTORY / DEFEAT OVERLAY                                          */}
      {/* ================================================================= */}
      {(hud.phase === 'victory' || hud.phase === 'defeat') && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#04060b]/86 p-6">
          <div className="w-full max-w-lg bg-[#0d131f] border border-[#64748b]/60 p-8 text-center shadow-2xl">
            <p className="text-xs font-semibold tracking-[0.18em] text-[#e2b86b] mb-2">
              ANATOLIA-7 ASTEROİD ÜSSÜ
            </p>
            <h2 className="font-display text-3xl font-bold text-white mb-4">
              {hud.phase === 'victory'
                ? 'ÇEKİRDEK REAKTÖRÜ KURTARILDI'
                : 'BASINÇ VE OKSİJEN KRİZİ'}
            </h2>
            <p className="text-sm text-[#cbd5e1] leading-relaxed mb-7">
              {hud.phase === 'victory'
                ? 'Baş Uzay Sistemleri Mimarı Enes Öztürk, Ağır Asteroid Kazı Makinesini durdurdu ve Anatolia-7 sistemlerini yeniden dengeledi.'
                : 'Uzay giysisinin basınç bütünlüğü veya oksijen rezervi kritik eşiğin altına düştü.'}
            </p>
            <button
              type="button"
              onClick={() => engineRef.current?.restartGame()}
              className="font-display px-7 py-3.5 text-sm font-bold tracking-[0.12em] text-[#05070b] bg-[#e2b86b] hover:bg-[#f0ca82] cursor-pointer whitespace-nowrap"
            >
              GÖREVİ YENİDEN BAŞLAT
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
