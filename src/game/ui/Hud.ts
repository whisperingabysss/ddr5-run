import { HudState, RAM_TIERS } from '../types';
import {
  svgAlert,
  svgBolt,
  svgCoin,
  svgMagnet,
  svgPause,
  svgShield,
  svgTrophy,
  svgVolumeOff,
  svgVolumeOn,
} from './icons';

export interface HudCallbacks {
  onStart: () => void;
  onResume: () => void;
  onRestart: () => void;
  onUpgrade: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
}

export class Hud {
  private readonly root: HTMLElement;
  private readonly scoreEl: HTMLElement;
  private readonly distanceEl: HTMLElement;
  private readonly chipsEl: HTMLElement;
  private readonly speedEl: HTMLElement;
  private readonly threatBanner: HTMLElement;
  private readonly bossHud: HTMLElement;
  private readonly bossNameEl: HTMLElement;
  private readonly bossHpFill: HTMLElement;
  private readonly bossBannerEl: HTMLElement;
  private readonly speechTicker: HTMLElement;
  private readonly powerUpBar: HTMLElement;
  private readonly pauseBtn: HTMLButtonElement;
  private readonly muteBtn: HTMLButtonElement;

  private readonly menuOverlay: HTMLElement;
  private readonly pauseOverlay: HTMLElement;
  private readonly gameOverOverlay: HTMLElement;
  private readonly menuHighScoreEl: HTMLElement;
  private readonly finalScoreEl: HTMLElement;
  private readonly finalDistanceEl: HTMLElement;
  private readonly finalChipsEl: HTMLElement;
  private readonly finalHighScoreEl: HTMLElement;
  private readonly gameOverReasonEl: HTMLElement;
  private readonly menuTierBadge: HTMLElement;
  private readonly hudTierLabel: HTMLElement;
  private readonly menuWalletEl: HTMLElement;
  private readonly menuUpgradeInfoEl: HTMLElement;
  private readonly menuUpgradeBtn: HTMLButtonElement;
  private readonly overWalletEl: HTMLElement;
  private readonly overUpgradeInfoEl: HTMLElement;
  private readonly overUpgradeBtn: HTMLButtonElement;

  constructor(container: HTMLElement, callbacks: HudCallbacks) {
    this.root = document.createElement('div');
    this.root.className = 'hud-root';
    this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-stats">
          <div class="stat-card">
            <span class="stat-label">SCORE</span>
            <span class="stat-val" id="hud-score">0</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">DIST</span>
            <span class="stat-val" id="hud-dist">0m</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">SAMCOINS</span>
            <span class="stat-val gold" id="hud-chips">0</span>
          </div>
          <div class="stat-card">
            <span class="stat-label" id="hud-tier-label">DDR3 2GB</span>
            <span class="stat-val cyan" id="hud-speed">1333 MT/s</span>
          </div>
        </div>
        <div class="hud-actions">
          <button class="icon-btn" id="btn-mute" title="Mute / Unmute (M)">${svgVolumeOn}</button>
          <button class="icon-btn" id="btn-pause" title="Pause (P)">${svgPause}</button>
        </div>
      </div>

      <div class="threat-banner hidden" id="threat-banner">${svgAlert}<span>SAM ALTMAN IS CLOSING IN!</span>${svgAlert}</div>
      <div class="boss-hud hidden" id="boss-hud">
        <div class="boss-header">
          <span class="boss-name" id="boss-name">SENIOR OPENAI DEV</span>
          <span class="boss-sub" id="boss-banner">${svgBolt}<span>FIBER OPTIC LASER ACTIVE!</span></span>
        </div>
        <div class="boss-hp-track">
          <div class="boss-hp-fill" id="boss-hp-fill"></div>
        </div>
      </div>
      <div class="speech-ticker hidden" id="speech-ticker"></div>
      <div class="powerup-bar" id="powerup-bar"></div>

      <div class="overlay" id="overlay-menu">
        <div class="panel">
          <div class="badge" id="menu-tier-badge">2GB DDR3 // 1333 MT/s</div>
          <h1 class="title">DDR5 RUN</h1>
          <p class="subtitle">Escape Sam Altman before he feeds you into the $7T Stargate cluster.</p>
          <div class="upgrade-card">
            <div class="upgrade-top">
              <span class="wallet-row">${svgCoin}<span>WALLET: <strong id="menu-wallet">0</strong> SAMCOINS</span></span>
              <span class="upgrade-next" id="menu-upgrade-info">Next: 8GB DDR4</span>
            </div>
            <button class="upg-btn" id="btn-menu-upgrade">UPGRADE RAM (50 SAMCOINS)</button>
          </div>
          <div class="controls-grid">
            <div><kbd>A</kbd> <kbd>D</kbd> / <kbd>←</kbd> <kbd>→</kbd><span>Switch Lanes</span></div>
            <div><kbd>W</kbd> / <kbd>↑</kbd> / <kbd>Space</kbd><span>Jump Over Blades</span></div>
            <div><kbd>S</kbd> / <kbd>↓</kbd><span>Slide Under Lasers</span></div>
          </div>
          <div class="best-line">HIGH SCORE: <strong id="menu-highscore">0</strong></div>
          <button class="cta-btn" id="btn-start">RUN FOR YOUR MEMORY</button>
          <div class="hint">Press Space or Enter to start • Touch swipes supported</div>
        </div>
      </div>

      <div class="overlay hidden" id="overlay-pause">
        <div class="panel">
          <h2 class="title-sm">PAUSED</h2>
          <p class="subtitle">Sam is waiting with an empty DIMM slot.</p>
          <div class="btn-row">
            <button class="cta-btn" id="btn-resume">RESUME</button>
            <button class="sec-btn" id="btn-pause-restart">RESTART</button>
          </div>
        </div>
      </div>

      <div class="overlay hidden" id="overlay-gameover">
        <div class="panel danger">
          <div class="badge danger">CLUSTER ALLOCATED</div>
          <h2 class="title-sm">CAUGHT BY SAM</h2>
          <p class="reason" id="gameover-reason"></p>
          <div class="summary-grid">
            <div><span>SCORE</span><strong id="final-score">0</strong></div>
            <div><span>DISTANCE</span><strong id="final-dist">0m</strong></div>
            <div><span>SAMCOINS</span><strong id="final-chips">0</strong></div>
            <div><span>HIGH SCORE</span><strong id="final-high">0</strong></div>
          </div>
          <div class="upgrade-card">
            <div class="upgrade-top">
              <span class="wallet-row">${svgCoin}<span>WALLET: <strong id="over-wallet">0</strong> SAMCOINS</span></span>
              <span class="upgrade-next" id="over-upgrade-info">Next: 8GB DDR4</span>
            </div>
            <button class="upg-btn" id="btn-over-upgrade">UPGRADE RAM (50 SAMCOINS)</button>
          </div>
          <button class="cta-btn" id="btn-restart">BOOT AGAIN</button>
          <div class="hint">Press Space or Enter to retry</div>
        </div>
      </div>
    `;

    container.appendChild(this.root);

    this.scoreEl = this.root.querySelector('#hud-score')!;
    this.distanceEl = this.root.querySelector('#hud-dist')!;
    this.chipsEl = this.root.querySelector('#hud-chips')!;
    this.speedEl = this.root.querySelector('#hud-speed')!;
    this.threatBanner = this.root.querySelector('#threat-banner')!;
    this.bossHud = this.root.querySelector('#boss-hud')!;
    this.bossNameEl = this.root.querySelector('#boss-name')!;
    this.bossHpFill = this.root.querySelector('#boss-hp-fill')!;
    this.bossBannerEl = this.root.querySelector('#boss-banner')!;
    this.speechTicker = this.root.querySelector('#speech-ticker')!;
    this.powerUpBar = this.root.querySelector('#powerup-bar')!;
    this.pauseBtn = this.root.querySelector('#btn-pause')!;
    this.muteBtn = this.root.querySelector('#btn-mute')!;

    this.menuOverlay = this.root.querySelector('#overlay-menu')!;
    this.pauseOverlay = this.root.querySelector('#overlay-pause')!;
    this.gameOverOverlay = this.root.querySelector('#overlay-gameover')!;
    this.menuHighScoreEl = this.root.querySelector('#menu-highscore')!;
    this.finalScoreEl = this.root.querySelector('#final-score')!;
    this.finalDistanceEl = this.root.querySelector('#final-dist')!;
    this.finalChipsEl = this.root.querySelector('#final-chips')!;
    this.finalHighScoreEl = this.root.querySelector('#final-high')!;
    this.gameOverReasonEl = this.root.querySelector('#gameover-reason')!;
    this.menuTierBadge = this.root.querySelector('#menu-tier-badge')!;
    this.hudTierLabel = this.root.querySelector('#hud-tier-label')!;
    this.menuWalletEl = this.root.querySelector('#menu-wallet')!;
    this.menuUpgradeInfoEl = this.root.querySelector('#menu-upgrade-info')!;
    this.menuUpgradeBtn = this.root.querySelector('#btn-menu-upgrade')!;
    this.overWalletEl = this.root.querySelector('#over-wallet')!;
    this.overUpgradeInfoEl = this.root.querySelector('#over-upgrade-info')!;
    this.overUpgradeBtn = this.root.querySelector('#btn-over-upgrade')!;

    this.root.querySelector('#btn-start')!.addEventListener('click', callbacks.onStart);
    this.root.querySelector('#btn-resume')!.addEventListener('click', callbacks.onResume);
    this.root.querySelector('#btn-pause-restart')!.addEventListener('click', callbacks.onRestart);
    this.root.querySelector('#btn-restart')!.addEventListener('click', callbacks.onRestart);
    this.menuUpgradeBtn.addEventListener('click', callbacks.onUpgrade);
    this.overUpgradeBtn.addEventListener('click', callbacks.onUpgrade);
    this.pauseBtn.addEventListener('click', callbacks.onTogglePause);
    this.muteBtn.addEventListener('click', callbacks.onToggleMute);
  }

  public render(state: HudState): void {
    const tier = RAM_TIERS[state.tierIndex] ?? RAM_TIERS[0];
    const nextTier = RAM_TIERS[state.tierIndex + 1];

    this.scoreEl.textContent = state.score.toLocaleString();
    this.distanceEl.textContent = `${state.distance}m`;
    this.chipsEl.textContent = state.chips.toLocaleString();
    this.hudTierLabel.textContent = tier.shortLabel;
    this.speedEl.textContent = `${state.mtSpeed} MT/s`;
    this.menuTierBadge.textContent = `${tier.name} // ${tier.baseMt} MT/s // ${tier.scoreMult}x SCORE`;
    this.muteBtn.innerHTML = state.muted ? svgVolumeOff : svgVolumeOn;
    this.pauseBtn.style.display = state.phase === 'playing' || state.phase === 'paused' ? 'grid' : 'none';

    const updateShop = (
      walletEl: HTMLElement,
      infoEl: HTMLElement,
      btn: HTMLButtonElement
    ) => {
      walletEl.textContent = state.wallet.toLocaleString();
      if (!nextTier) {
        infoEl.textContent = tier.perk;
        btn.innerHTML = `${svgTrophy}<span>MAX TIER: FULL DATACENTER</span>`;
        btn.disabled = true;
      } else {
        infoEl.textContent = `Next: ${nextTier.name} (${nextTier.perk})`;
        btn.textContent = `UPGRADE TO ${nextTier.name} (${nextTier.cost} SAMCOINS)`;
        btn.disabled = state.wallet < nextTier.cost;
      }
    };
    updateShop(this.menuWalletEl, this.menuUpgradeInfoEl, this.menuUpgradeBtn);
    updateShop(this.overWalletEl, this.overUpgradeInfoEl, this.overUpgradeBtn);

    // Threat warning
    const showThreat = state.phase === 'playing' && state.samThreat > 0.65 && !state.boss.active;
    this.threatBanner.classList.toggle('hidden', !showThreat);

    // Boss HP Bar
    const showBoss = state.phase === 'playing' && state.boss.active;
    this.bossHud.classList.toggle('hidden', !showBoss);
    if (showBoss) {
      this.bossNameEl.textContent = state.boss.name;
      const icon = state.boss.isWarning ? svgAlert : svgBolt;
      this.bossBannerEl.innerHTML = `${icon}<span>${state.boss.bannerText}</span>`;
      const pct = Math.max(0, Math.min(100, (state.boss.hp / Math.max(1, state.boss.maxHp)) * 100));
      this.bossHpFill.style.width = `${pct}%`;
    }

    // Keep screen unobstructed while Sam's actual podcast clip plays
    this.speechTicker.classList.add('hidden');

    // Active power-ups pills
    const pills: string[] = [];
    if (state.powerUps.xmp > 0) {
      pills.push(`<div class="pu-pill xmp">${svgBolt}<span>XMP OVERCLOCK ${state.powerUps.xmp.toFixed(1)}s</span></div>`);
    }
    if (state.powerUps.shield) {
      pills.push(`<div class="pu-pill shield">${svgShield}<span>THERMAL PASTE SHIELD</span></div>`);
    }
    if (state.powerUps.magnet > 0) {
      pills.push(`<div class="pu-pill magnet">${svgMagnet}<span>DUAL-CHANNEL MAGNET ${state.powerUps.magnet.toFixed(1)}s</span></div>`);
    }
    this.powerUpBar.innerHTML = pills.join('');

    // Overlays
    this.menuOverlay.classList.toggle('hidden', state.phase !== 'menu');
    this.pauseOverlay.classList.toggle('hidden', state.phase !== 'paused');
    this.gameOverOverlay.classList.toggle('hidden', state.phase !== 'gameover');

    this.menuHighScoreEl.textContent = state.highScore.toLocaleString();
    if (state.phase === 'gameover') {
      this.gameOverReasonEl.textContent = state.gameOverReason;
      this.finalScoreEl.textContent = state.score.toLocaleString();
      this.finalDistanceEl.textContent = `${state.distance}m`;
      this.finalChipsEl.textContent = state.chips.toLocaleString();
      this.finalHighScoreEl.textContent = state.highScore.toLocaleString();
    }
  }
}
