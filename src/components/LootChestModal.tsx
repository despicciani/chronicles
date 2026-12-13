import { Archive, Check, Coins, FlaskConical, Gem, Mail, Minus, Package, Plus, Shield, Shirt, Sword, Trash2, Users, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useCampaignFields } from '../context/campaign/useCampaign';
import {LootDivision} from './LootDivision';
import {personalLoot,evenShares} from '../shared/lootClaims';
import {lootProblem} from '../shared/parcel';
import { GearOffer } from './GearOffer';
import { OrnateFrame } from './OrnateFrame';

const lootIcons = { Arma: Sword, Armadura: Shirt, Escudo: Shield, 'Consumível': FlaskConical, Acessório: Gem, 'Item Mágico': Gem, Equipamento: Package, Carta: Mail };

export const LootChestModal: React.FC = () => {
  const { campaign, role, myCharacter, updateCampaign, claimChest } = useCampaignFields('campaign', 'role', 'myCharacter', 'updateCampaign', 'claimChest');
  const [addItemId, setAddItemId] = useState(campaign.compendium.items[0]?.id || '');
  const [addQty, setAddQty] = useState(1);
  const [addGold, setAddGold] = useState(50);
  const [minimizedChestId, setMinimizedChestId] = useState<string | null>(null);

  const chest = campaign.activeLootChest;

  useEffect(() => {
    const items = campaign.compendium.items;
    if (items.length > 0 && !items.some((i) => i.id === addItemId)) {
      setAddItemId(items[0].id);
    }
  }, [campaign.compendium.items, addItemId]);

  useEffect(() => {
    if (!chest || !chest.open) {
      setMinimizedChestId(null);
      return;
    }
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && minimizedChestId !== chest.id) {
        if (role !== 'gm') setMinimizedChestId(chest.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chest, minimizedChestId, role]);

  if (!chest || !chest.open) return null;

  const received=personalLoot(chest,myCharacter?.id);
  if (role !== 'gm' && minimizedChestId === chest.id) {
    return (
      <button
        type="button"
        onClick={() => setMinimizedChestId(null)}
        className="fixed bottom-20 right-4 z-[60] rpg-btn-primary px-3.5 py-2 rounded-lg text-xs font-display font-bold flex items-center gap-2 shadow-2xl cursor-pointer animate-ui-enter"
        title="Reabrir Baú de Saque"
      >
        <Archive className="w-4 h-4" />
        <span>Abrir {chest.title}{received.length>0?' · Ver recebidos':''}</span>
      </button>
    );
  }

  const canClaim = role === 'player' && Boolean(myCharacter);

  const recipients = campaign.characters.filter(c => !chest.recipientIds || chest.recipientIds.includes(c.id));
  const shares=evenShares(recipients.map(h=>h.id),chest.gold);
  const closeChest = () => updateCampaign(prev => prev.activeLootChest?.id === chest.id ? { ...prev, activeLootChest: { ...prev.activeLootChest, open: false } } : prev);
  const claimItem = (itemId: string) => claimChest({ chestId: chest.id, kind: 'item', itemId });
  const claimGold = (split: boolean) => claimChest({ chestId: chest.id, kind: split ? 'split' : 'gold' });
  const toggleRecipient = (id: string) => updateCampaign(prev => {
    const live = prev.activeLootChest;
    if (!live || live.id !== chest.id) return prev;
    const ids = live.recipientIds ?? prev.characters.map(c => c.id);
    return { ...prev, activeLootChest: { ...live, recipientIds: ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id] } };
  });

  return (
    <div
      data-modal-overlay="true"
      data-sub-overlay="true" role="dialog" aria-modal="true" aria-label={chest.title}
      className="fixed inset-0 z-[72] bg-[#040508]/80 backdrop-blur-[3px] flex items-center justify-center p-4 pointer-events-auto"
    >
      <div className="loot-window w-full animate-modal-unfurl">
        <OrnateFrame
          accentColor="#b89146"
          cornerSize={16}
          className="grimoire-volume rpg-panel rpg-grain rounded-lg overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div
            className="entity-masthead px-4 py-3 border-b flex items-center justify-between gap-2 bg-[#0d0f16]"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Archive className="loot-crest shrink-0" />
              <div className="min-w-0">
                <h2 className="font-chronicle font-black text-lg chronicle-gold-text truncate">
                  {chest.title}
                </h2>
                <p className="text-[11px] opacity-75">
                  {role === 'gm'
                    ? 'Adicione ouro/itens ao vivo ou feche o baú quando terminarem.'
                    : 'Clique em Pegar para enviar o saque direto para sua mochila!'}
                </p>
              </div>
            </div>
            {role === 'gm' ? (
              <button
                type="button"
                onClick={closeChest}
                className="rpg-card p-1.5 rounded text-amber-200 hover:border-amber-400 cursor-pointer"
                title="Fechar Baú para todos"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setMinimizedChestId(chest.id)}
                className="rpg-card p-1.5 rounded text-amber-200 hover:border-amber-400 cursor-pointer"
                title="Minimizar Baú localmente (Esc)"
              >
                <Minus className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="loot-ledger text-xs">
            {/* Gold Row */}
            <div className="loot-purse">
              <div className="flex items-center gap-2">
                <Coins className="w-5 h-5 text-amber-400" />
                <div>
                  <div className="font-display font-bold text-sm text-amber-200">
                    {chest.gold > 0 ? `${chest.gold} PO` : chest.goldClaimedBy ? 'Ouro recolhido' : 'Sem ouro'}
                  </div>
                  {chest.gold > 0 && campaign.characters.length > 0 && (
                    <details className="loot-shares">
                      <summary>Ver divisão do ouro</summary>
                      <ul>{campaign.characters.map((hero) => (
                        <li key={hero.id}><label>{role === 'gm' && <input type="checkbox" checked={recipients.includes(hero)} onChange={() => toggleRecipient(hero.id)}/>} {hero.name}</label><strong>{recipients.includes(hero) ? (shares.find(s=>s.heroId===hero.id)?.quantity??0) : 0} PO</strong></li>
                      ))}</ul>
                    </details>
                  )}
                  {chest.goldClaimedBy && (
                    <div className="text-[10px] text-emerald-300">
                      ✓ {chest.goldClaimedBy}
                    </div>
                  )}
                </div>
              </div>
              {chest.gold > 0 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => claimGold(true)}
                    disabled={!recipients.length}
                    className="rpg-btn-primary px-2.5 py-1 rounded text-[11px] flex items-center gap-1 cursor-pointer"
                    title="Dividir entre os heróis selecionados"
                  >
                    <Users className="w-3.5 h-3.5" /> Dividir entre heróis
                  </button>
                  {canClaim && (
                    <button
                      type="button"
                      onClick={() => claimGold(false)}
                      className="rpg-card px-2.5 py-1 rounded text-[11px] hover:border-amber-400 cursor-pointer"
                    >
                      Pegar todo o ouro
                    </button>
                  )}
                </div>
              )}
              {role==='player'&&received.length>0&&<section className="loot-personal" aria-live="polite">
                <strong>Você recebeu</strong>
                {received.map(row=><p key={row.itemId?'item-'+row.itemId:'gold'}>{row.quantity}{row.itemId?'× ':' '}{row.name}</p>)}
              </section>}
            </div>

            {/* Items List */}
            <div className="loot-manifest space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider font-display text-amber-300/80">
                Itens no baú <span>{chest.items.filter(item => !item.claimedBy).length} de {chest.items.length} lotes disponíveis</span>
              </div>
              {chest.items.length === 0 ? (
                <div className="text-center italic opacity-60 py-4 font-lore">
                  Nenhum item colocado no baú ainda.
                </div>
              ) : (
                chest.items.map((entry) => {
                  const def = campaign.compendium.items.find((i) => i.id === entry.itemId);
                  const problem=lootProblem(def,entry.quantity);
                  const Icon = def ? lootIcons[def.type] || Package : Package;
                  return (
                    <div
                      key={JSON.stringify([chest.id,entry.id,entry.itemId])}
                      className="loot-entry" data-claimed={Boolean(entry.claimedBy)}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="loot-item-icon"><Icon size={18} aria-hidden="true" /></span>
                        <div className="min-w-0">
                          <div className="font-display font-bold text-amber-100 truncate">
                            {entry.quantity}× {def?.name || 'Item'}
                          </div>
                          <div className="loot-description">
                            {problem||def?.type}
                            {def?.description ? ` • ${def.description}` : ''}
                          </div>
                          {def&&!entry.claimedBy&&<GearOffer item={def} campaign={campaign} hero={role==='gm'?undefined:myCharacter??undefined} gm={role==='gm'}/>}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {entry.claimedBy ? (
                          <span className="loot-receipt">
                            <Check size={13} /> {entry.claimedBy}
                          </span>
                        ) : canClaim ? (
                          <button
                            type="button"
                            disabled={!!problem} title={problem} onClick={() => claimItem(entry.id)}
                            aria-label={`Pegar ${def?.name || 'item'}`}
                            className="rpg-btn-primary px-2.5 py-1 rounded text-[11px] cursor-pointer"
                          >
                            Pegar
                          </button>
                        ) : (
                          role==='gm'&&def&&!problem?<LootDivision key={entry.quantity} chest={chest} entry={entry} item={def} campaign={campaign} claim={claimChest}/>:
                          <span className="text-[10px] opacity-65">Disponível</span>
                        )}
                        {role === 'gm' && (
                          <button
                            type="button"
                            onClick={() =>
                              updateCampaign((prev) => ({
                                ...prev,
                                activeLootChest: prev.activeLootChest
                                  ? {
                                      ...prev.activeLootChest,
                                      items: prev.activeLootChest.items.filter((x) => x.id !== entry.id),
                                    }
                                  : null,
                              }))
                            }
                            className="p-1 rounded text-red-400 hover:bg-red-950/60 cursor-pointer"
                            aria-label={`Remover ${def?.name || 'item'} do baú`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* GM Live Add Controls */}
            {role === 'gm' && (
              <div className="loot-stock space-y-2">
                <div className="text-[10px] uppercase tracking-wider font-display text-amber-300">
                  Adicionar ao Baú (Mestre)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <select
                    value={addItemId}
                    aria-label="Item para adicionar"
                    onChange={(e) => setAddItemId(e.target.value)}
                    className="rpg-input flex-1 min-w-[160px] py-1 text-xs"
                  >
                    {campaign.compendium.items.map((it) => (
                      <option key={it.id} value={it.id}>
                        {it.name} ({it.type})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={addQty}
                    onChange={(e) => setAddQty(Math.max(1, Number(e.target.value) || 1))}
                    className="rpg-input w-14 py-1 text-center font-mono-dice"
                    title="Quantidade"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!addItemId) return;
                      updateCampaign((prev) => ({
                        ...prev,
                        activeLootChest: prev.activeLootChest
                          ? {
                              ...prev.activeLootChest,
                              items: [
                                ...prev.activeLootChest.items,
                                {
                                  id: `loot-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                                  itemId: addItemId,
                                  quantity: addQty,
                                },
                              ],
                            }
                          : null,
                      }));
                    }}
                    className="rpg-btn-primary px-2.5 py-1 rounded text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Item
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    value={addGold}
                    aria-label="Ouro para adicionar"
                    onChange={(e) => setAddGold(Math.max(1, Number(e.target.value) || 10))}
                    className="rpg-input w-24 py-1 text-center font-mono-dice"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateCampaign((prev) => ({
                        ...prev,
                        activeLootChest: prev.activeLootChest
                          ? {
                              ...prev.activeLootChest,
                              gold: (prev.activeLootChest.gold || 0) + addGold,
                              goldClaimedBy: undefined,
                            }
                          : null,
                      }))
                    }
                    className="rpg-card px-2.5 py-1 rounded text-xs hover:border-amber-400 cursor-pointer flex items-center gap-1"
                  >
                    <Coins className="w-3.5 h-3.5 text-amber-400" /> +Ouro
                  </button>
                </div>
              </div>
            )}
          </div>
        </OrnateFrame>
      </div>
    </div>
  );
};
