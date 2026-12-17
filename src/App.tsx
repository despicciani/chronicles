import {MapVisitProvider} from './components/stage/MapVisit';
import { ClueArtifact } from './components/ClueArtifact';
import { PlayerLevelUpNotice } from './components/PlayerLevelUpNotice';
import { Eye, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { CharacterSheetModal } from './components/CharacterSheetModal';
import { CinematicOverlays } from './components/CinematicOverlays';
import {SaveWarning} from './components/SaveWarning';
import { SessionLink } from './components/SessionLink';
import { StrikeAudience } from './components/StrikeAudience';
import { CombatDuelOverlay } from './components/CombatDuelOverlay';
import { CompendiumModal } from './components/CompendiumModal';
import { DiaryModal } from './components/DiaryModal';
import { EntitySheetHost } from './components/EntitySheetModal';
import { GMShieldModal } from './components/GMShieldModal';
import { InitiativeBar } from './components/InitiativeBar';
import { InitiativeCeremonyOverlay } from './components/InitiativeCeremonyOverlay';
import { InspectEntityModal } from './components/InspectEntityModal';
import { LobbyScreen } from './components/LobbyScreen';
import { LootChestModal } from './components/LootChestModal';
import { OrnateFrame } from './components/OrnateFrame';
import { LocalNotesArchive } from './components/LocalNotesArchive';
import { PlayerActionHUD } from './components/PlayerActionHUD';
import { PlayerCharacterSetupModal } from './components/PlayerCharacterSetupModal';
import { PolyhedralDiceOverlay } from './components/PolyhedralDiceOverlay';
import { SpellReviewHost } from './components/FocusControl';
import { PromptDialogHost } from './components/PromptDialog';
import { QuestLogModal } from './components/QuestLogModal';
import { RightSidebar } from './components/RightSidebar';
import { SoundDesk } from './components/SoundboardModal';
import { StageCanvas } from './components/StageCanvas';
import { GrimoireNavigation } from './components/GrimoireNavigation';
import {RecordingPanel} from './components/RecordingPanel';
import { ActiveModalType, TopHeader } from './components/TopHeader';
import { useCampaignFields } from './context/campaign/useCampaign';
import { CampaignProvider } from './context/CampaignContext';

import { SaveClue } from './components/FieldBook';

const HandoutOverlay: React.FC = () => {
  const { activeHandout, handoutCount, dismissHandout, markClueOpen, resolveAssetUrl } = useCampaignFields('markClueOpen','activeHandout', 'handoutCount', 'dismissHandout', 'resolveAssetUrl');

  useEffect(() => {
    if (!activeHandout) return;
    markClueOpen(activeHandout.id);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismissHandout();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeHandout, dismissHandout,markClueOpen]);

  if (!activeHandout) return null;

  const isSecret = Boolean(
    activeHandout.targetPlayerName ||
      (activeHandout.recipientCharacterIds &&
        activeHandout.recipientCharacterIds.length > 0)
  );

  return (
    <div
      data-modal-overlay="true"
      data-sub-overlay="true"
      className="fixed inset-0 z-[65] bg-[#040508]/82 backdrop-blur-[3px] flex items-center justify-center p-4"
      onClick={dismissHandout}
    >
      <OrnateFrame
        accentColor={isSecret ? '#9561ce' : '#b89146'}
        cornerSize={16}
        className="rpg-panel rpg-grain rounded-lg max-w-xl w-full overflow-hidden animate-modal-unfurl"
      >
        <div role="dialog" aria-modal="true" aria-label={activeHandout.title || 'Pista'} onClick={(e) => e.stopPropagation()}>
          <div
            className="px-5 py-3.5 border-b flex items-start justify-between gap-3 bg-[#0d0f16]"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="min-w-0">
              {isSecret && (
                <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] px-2 py-0.5 rounded bg-[#231934] text-[#d5bdf5] border border-[#9561ce]/45 font-display font-semibold mb-1.5">
                  <Eye className="w-3 h-3" />
                  <span>
                    Sussurro Secreto — Somente você percebeu
                    {activeHandout.targetPlayerName ? ` (${activeHandout.targetPlayerName})` : ''}
                  </span>
                </span>
              )}
              {!isSecret && <span className="font-display text-sm">Pista da mesa</span>}
            </div>
            <button
              type="button"
              onClick={dismissHandout}
              className="rpg-card w-8 h-8 rounded flex items-center justify-center text-[#a69b88] hover:text-[#ece4d5] cursor-pointer shrink-0"
              title="Fechar (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-4 bg-[#090b10] max-h-[78vh] overflow-auto">
            <ClueArtifact key={activeHandout.id}
              {...activeHandout} imageUrl={activeHandout.imageUrl ? resolveAssetUrl(activeHandout.imageUrl) : undefined}/>
            <div className="flex flex-wrap items-center gap-3 justify-between">
              <SaveClue key={activeHandout.id} clue={activeHandout}/>
              <button
                type="button"
                onClick={dismissHandout}
                className="rpg-btn-primary px-4 py-1.5 rounded text-xs cursor-pointer"
              >
                {handoutCount>1?'Próxima pista · '+(handoutCount-1):'Fechar Pista'}
              </button>
            </div>
          </div>
        </div>
      </OrnateFrame>
    </div>
  );
};

import { Vigil } from './components/Vigil';

const TabletopWorkspace: React.FC = () => {
  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);
  const [testRecipients, setTestRecipients] = useState<string[]>();
  const [chronicleOpen, setChronicleOpen] = useState(false);
  const { loading, inLobby, role, hasGmPrivilege, myCharacter, pendingManualRoll, activeHandout } =
    useCampaignFields(
      'loading', 'inLobby', 'role', 'hasGmPrivilege', 'myCharacter', 'pendingManualRoll',
      'activeHandout'
    );

  useEffect(() => { if (activeModal !== 'gm-shield') setTestRecipients(undefined); }, [activeModal]);

  // Global desktop RPG shortcuts: C = Sheet, Tab = Chronicle Drawer, Esc = Close Modal
  useEffect(() => {
    if (loading || inLobby) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape' && activeModal) {
        if (
          pendingManualRoll ||
          activeHandout ||
          document.querySelector('[data-prompt-dialog="true"], [data-sub-overlay="true"]')
        ) {
          return;
        }
        e.preventDefault();
        setActiveModal(null);
        return;
      }

      if (isEditable || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector('[data-prompt-dialog="true"]')) return;

      if (e.key === 'Tab' && !activeModal) {
        if (document.querySelector('[data-modal-overlay="true"], [data-settings-menu]')) return;
        e.preventDefault();
        setChronicleOpen((v) => !v);
        return;
      }

      if ((e.key === 'c' || e.key === 'C') && !e.repeat) {
        if (!activeModal && document.querySelector('[data-modal-overlay="true"]')) return;
        e.preventDefault();
        setActiveModal((curr) => (curr === 'sheet' ? null : 'sheet'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [loading, inLobby, activeModal, pendingManualRoll, activeHandout]);

  if (loading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center gap-2.5 bg-[#08090d]">
        <div className="font-chronicle font-black text-3xl tracking-[0.24em] chronicle-gold-text">
          CHRONICLES
        </div>
        <div className="font-lore italic text-sm text-[#a69b88]">
          Abrindo os tomos da campanha...
        </div>
      </div>
    );
  }

  if (inLobby) {
    return <><LobbyScreen /><RecordingPanel lobby key="records-lobby"/></>;
  }

  const needsCharacterOnboarding = role === 'player' && !hasGmPrivilege && !myCharacter;

  return (
    <div className="table-interior h-screen w-screen overflow-hidden relative bg-[#07080c]">
      {/* Full-bleed tactical map fills 100% of the viewport */}
      <main className="fixed inset-0 flex overflow-hidden">
        <StageCanvas onOpenSheet={() => setActiveModal('sheet')} onRequestTest={ids => { setTestRecipients(ids); setActiveModal('gm-shield'); }} />
      </main>

      {/* Slim anchored 44px top chrome */}
      <SessionLink onChronicle={()=>setChronicleOpen(true)}/>
      <RecordingPanel/>
      <StrikeAudience/>
      <Vigil key={role} open={setActiveModal} chronicle={()=>setChronicleOpen(true)} blocked={Boolean(activeModal || pendingManualRoll || activeHandout || needsCharacterOnboarding)}/>
      <TopHeader activeModal={activeModal} setActiveModal={setActiveModal} />

      {/* Floating Initiative Rail (renders only during active combat) */}
      <InitiativeBar />

      {/* Unified Right Chronicle Drawer (Combat Log + Dice + RP Chat) */}
      <RightSidebar
        open={chronicleOpen}
        onOpen={() => setChronicleOpen(true)}
        onClose={() => setChronicleOpen(false)}
      />

      {/* Bottom Anchored Action Hotbar (Player) / Tactical Command Dock (GM) */}
      <PlayerActionHUD
        onOpenNotesArchive={() => setActiveModal('notes-archive')}
        onOpenSheet={() => setActiveModal('sheet')}
        diceDrawerOpen={chronicleOpen}
        onToggleDiceDrawer={() => setChronicleOpen((v) => !v)}
      />

      <LootChestModal />
      <InspectEntityModal />

      {activeModal === 'notes-archive' && <LocalNotesArchive onClose={() => setActiveModal(null)} />}
      {activeModal === 'sheet' && (
        <CharacterSheetModal onClose={() => setActiveModal(null)} />
      )}
      <GrimoireNavigation.Provider value={{ active: activeModal, isGM: role === 'gm', open: setActiveModal }}>
      {activeModal === 'compendium' && (
        <CompendiumModal mode="rules" onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'bestiary' && (
        <CompendiumModal mode="bestiary" onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'npcs' && (
        <DiaryModal mode="npcs" onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'gm-shield' && (
        <GMShieldModal key={testRecipients?.join(',')} initialRecipients={testRecipients} onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'diary' && (
        <DiaryModal mode="diary" onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'quests' && (
        <QuestLogModal onClose={() => setActiveModal(null)} />
      )}
      <SoundDesk open={activeModal==='soundboard'} blocked={!!activeModal || !!activeHandout || !!pendingManualRoll} setOpen={v=>setActiveModal(v?'soundboard':null)}/>
      </GrimoireNavigation.Provider>

      {needsCharacterOnboarding ? (
        <PlayerCharacterSetupModal />
      ) : (
        <>
          <CinematicOverlays />
          <PlayerLevelUpNotice />
          <InitiativeCeremonyOverlay />
          <CombatDuelOverlay />
          <PolyhedralDiceOverlay />
          <HandoutOverlay />
        </>
      )}
    </div>
  );
};

export function App() {
  return (
    <CampaignProvider>
      <MapVisitProvider><TabletopWorkspace /></MapVisitProvider>
      <EntitySheetHost />
      <PromptDialogHost />
      <SpellReviewHost />
      <SaveWarning />
    </CampaignProvider>
  );
}

export default App;
