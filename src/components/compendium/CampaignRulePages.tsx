import { useState } from 'react';
import { Settings, Shield, Swords, Flame, Dices, Users, Heart, Sparkles, Trash2, Plus, X } from 'lucide-react';
import { CreateEntry } from './CreateEntry';
import { DEFAULT_XP_THRESHOLDS, getCampaignDamageTypes, getXpThresholds } from '../../shared/rulesEngine';
import type { AttributeDef, Compendium, SkillDef } from '../../shared/types';
import { useCampaignFields } from '../../context/campaign/useCampaign';
import { TacticalRules } from '../sheet/TacticalRules';
import { searchText } from '../../utils/searchText';

const chapters = [
  { id: 'rule-settings', label: 'Sistema d20', Icon: Settings },
  { id: 'tactical', label: 'Combate', Icon: Shield },
  { id: 'rule-swords', label: 'Atributos', Icon: Swords },
  { id: 'rule-flame', label: 'Tipos de dano', Icon: Flame },
  { id: 'rule-dices', label: 'Perícias e resistências', Icon: Dices },
  { id: 'rule-users', label: 'Criação de heróis', Icon: Users },
  { id: 'rule-heart', label: 'Recursos', Icon: Heart },
  { id: 'rule-sparkles', label: 'Experiência', Icon: Sparkles },
];

export function CampaignRulePages({ updateCompendium }: {
  updateCompendium: <K extends keyof Compendium>(key: K, entries: Compendium[K]) => void;
}) {
  const { campaign, role, updateCampaign } = useCampaignFields('campaign', 'role', 'updateCampaign');
  const canEdit = role === 'gm';
  const campaignDamageTypes = getCampaignDamageTypes(campaign);
  const [chapter, setChapter] = useState('rule-settings');
  const [skillQuery, setSkillQuery] = useState('');
  const [skillScope, setSkillScope] = useState('all');
  const matchingSkills = campaign.compendium.skills.filter(s => (skillScope === 'all' || Boolean(s.isSavingThrow) === (skillScope === 'save')) &&
    searchText([s.name,s.description,campaign.compendium.attributes.find(a => a.id === s.defaultAttributeId)?.name].filter(Boolean).join(' ')).includes(searchText(skillQuery)));
  return <div className="codex-rules">
    <nav aria-label="Capítulos das regras" className="codex-chapters">{chapters.map(({id,label,Icon}) =>
      <button key={id} type="button" aria-current={id === chapter ? 'page' : undefined} onClick={() => setChapter(id)}><Icon size={17}/>{label}</button>)}</nav>
    <section className="codex-rule-page" key={chapter}>
      {chapter === 'tactical' && <TacticalRules settings={campaign.settings} onChange={canEdit ? patch =>
        updateCampaign(prev => ({ ...prev, settings: { ...prev.settings, ...patch } })) : undefined}/>}
      {chapter === 'rule-settings' && <div id="rule-settings" tabIndex={-1} className="rpg-card rounded-lg p-4 space-y-3">
        <h3 className="font-display font-bold text-sm"><Settings size={17} aria-hidden="true" />Configurações Gerais do Sistema d20</h3>
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="col-span-2">
            <label className="block mb-1">Nome da Campanha</label>
            <input
              disabled={!canEdit}
              type="text"
              value={campaign.name}
              onChange={(e) =>
                updateCampaign((p) => ({ ...p, name: e.target.value }))
              }
              className="rpg-input w-full"
            />
          </div>
          <div>
            <label className="block mb-1">Nome do Recurso (Mana/Foco)</label>
            <input
              disabled={!canEdit}
              type="text"
              value={campaign.settings.resourceName}
              onChange={(e) =>
                updateCampaign((p) => ({
                  ...p,
                  settings: { ...p.settings, resourceName: e.target.value },
                }))
              }
              className="rpg-input w-full"
            />
          </div>
          <div>
            <label className="block mb-1">Sigla do Recurso</label>
            <input
              disabled={!canEdit}
              type="text"
              value={campaign.settings.resourceShort}
              onChange={(e) =>
                updateCampaign((p) => ({
                  ...p,
                  settings: { ...p.settings, resourceShort: e.target.value },
                }))
              }
              className="rpg-input w-full"
            />
          </div>
          <div>
            <label className="block mb-1">Defesa / CA Base</label>
            <input
              disabled={!canEdit}
              type="number"
              value={campaign.settings.baseDefense}
              onChange={(e) =>
                updateCampaign((p) => ({
                  ...p,
                  settings: { ...p.settings, baseDefense: Number(e.target.value) },
                }))
              }
              className="rpg-input w-full"
            />
          </div>
          <div>
            <label className="block mb-1">Metros por Quadrado</label>
            <input
              disabled={!canEdit}
              type="number"
              step="0.5"
              value={campaign.settings.gridSquareMeters}
              onChange={(e) =>
                updateCampaign((p) => ({
                  ...p,
                  settings: { ...p.settings, gridSquareMeters: Number(e.target.value) },
                }))
              }
              className="rpg-input w-full"
            />
          </div>
        </div>
        <div className="flex flex-col gap-1.5 text-xs pt-1">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              disabled={!canEdit}
              type="checkbox"
              checked={campaign.settings.useProficiencyBonus}
              onChange={(e) =>
                updateCampaign((p) => ({
                  ...p,
                  settings: { ...p.settings, useProficiencyBonus: e.target.checked },
                }))
              }
              className="accent-amber-500"
            />
            <span>Usar Bônus de Proficiência estilo D&amp;D 5e (+2 a +6)</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              disabled={!canEdit}
              type="checkbox"
              checked={campaign.settings.useHalfLevelBonus}
              onChange={(e) =>
                updateCampaign((p) => ({
                  ...p,
                  settings: { ...p.settings, useHalfLevelBonus: e.target.checked },
                }))
              }
              className="accent-amber-500"
            />
            <span>Somar Metade do Nível estilo Tormenta20 (+Nível/2)</span>
          </label>
        </div>
      </div>}
      {chapter === 'rule-swords' && <div id="rule-swords" tabIndex={-1} className="rpg-card rounded-lg p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold text-sm"><Swords size={17} aria-hidden="true" />Atributos do Sistema</h3>
          {canEdit && (
            <CreateEntry label="Novo atributo" codeRequired onCreate={(name, code) => {
                if (campaign.compendium.attributes.some(a => a.code.toLowerCase() === code || a.id === code)) return 'Esse código já é usado por outro atributo.';
                const newAttr: AttributeDef = { id: code, code, name, shortName: code.slice(0, 3).toUpperCase(), description: 'Atributo customizado.' };
                updateCompendium('attributes', [...campaign.compendium.attributes, newAttr]);
              }}/>
          )}
        </div>

        <div className="space-y-1.5">
          {campaign.compendium.attributes.map((attr) => !canEdit ? <article key={attr.id} className="codex-definition">
          <strong>{attr.name}</strong><small>{attr.shortName} · @{attr.code}</small>{attr.description && <p>{attr.description}</p>}
        </article> : (
            <details key={attr.id} className="rule-editor-row">
              <summary><strong>{attr.name}</strong><small>{attr.shortName + ' · @' + attr.code}</small></summary>
              <div
              
              className="flex items-center gap-2 p-2 rounded border text-xs"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <span className="font-mono-dice font-bold px-1.5 py-0.5 rounded bg-black/25">
                @{attr.code}
              </span>
              <input
                disabled={!canEdit}
                type="text"
                aria-label="Nome" value={attr.name}
                onChange={(e) =>
                  updateCompendium(
                    'attributes',
                    campaign.compendium.attributes.map((a) =>
                      a.id === attr.id ? { ...a, name: e.target.value } : a
                    )
                  )
                }
                className="rpg-input flex-1 py-1"
              />
              <input
                disabled={!canEdit}
                type="text"
                aria-label="Sigla" value={attr.shortName}
                onChange={(e) =>
                  updateCompendium(
                    'attributes',
                    campaign.compendium.attributes.map((a) =>
                      a.id === attr.id ? { ...a, shortName: e.target.value } : a
                    )
                  )
                }
                className="rpg-input w-14 text-center py-1"
              />
              {canEdit && campaign.compendium.attributes.length > 1 && (
                <button
                  onClick={() =>
                    updateCompendium(
                      'attributes',
                      campaign.compendium.attributes.filter((a) => a.id !== attr.id)
                    )
                  }
                  aria-label={'Excluir ' + attr.name} className="text-red-400 p-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              </div>
              <label>Descrição<textarea className="rpg-input w-full" rows={2} value={attr.description || ''} onChange={e => updateCompendium('attributes', campaign.compendium.attributes.map(row => row.id === attr.id ? { ...row, description: e.target.value } : row))}/></label>
            </details>
          ))}
        </div>
      </div>}
      {chapter === 'rule-flame' && <div id="rule-flame" tabIndex={-1} className="rpg-card rounded-lg p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold text-sm"><Flame size={17} aria-hidden="true" />
            Tipos de Dano da Campanha ({campaignDamageTypes.length})
          </h3>
          {canEdit && (
            <CreateEntry label="Novo tipo de dano" onCreate={(name) => {
                if (campaignDamageTypes.some(t => searchText(t) === searchText(name))) return 'Esse tipo de dano já existe.';
                updateCompendium('customDamageTypes', [...(campaign.compendium.customDamageTypes || []), name]);
              }}/>
          )}
        </div>
        <p className="text-[11px] opacity-75">
          Em um tipo personalizado, use “6 Corte + 4 Fogo” para dividir o dano na proporção 6 para 4. “Corte / Fogo” divide igualmente. “Corte ou Fogo” usa o tipo mais eficaz contra o alvo.
        </p>
        <div className="flex flex-wrap gap-1.5">
          {campaignDamageTypes.map((dt) => {
            const isCustom = (campaign.compendium.customDamageTypes || []).includes(dt);
            return (
              <span
                key={dt}
                className={`px-2 py-0.5 rounded text-[11px] border flex items-center gap-1 ${
                  isCustom
                    ? 'bg-amber-950/70 border-amber-400/50 text-amber-200'
                    : 'bg-black/30 border-white/15'
                }`}
              >
                <span>{dt}</span>
                {canEdit && isCustom && (
                  <button
                    type="button"
                    onClick={() =>
                      updateCompendium(
                        'customDamageTypes',
                        (campaign.compendium.customDamageTypes || []).filter((x) => x !== dt)
                      )
                    }
                    className="text-red-400 hover:text-red-300 cursor-pointer"
                    title="Remover tipo customizado"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </span>
            );
          })}
        </div>
      </div>}
      {chapter === 'rule-dices' && <div id="rule-dices" tabIndex={-1} className="rpg-card rounded-lg p-4 space-y-2.5 flex flex-col min-h-0">
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold text-sm"><Dices size={17} aria-hidden="true" />
            Perícias &amp; Resistências ({campaign.compendium.skills.length})
          </h3>
          {canEdit && (
            <CreateEntry label="Nova perícia" onCreate={(name) => {
                const newSkill: SkillDef = { id: 'sk-' + Date.now(), name, defaultAttributeId: campaign.compendium.attributes[0]?.id || 'int', isSavingThrow: skillScope === 'save' };
                updateCompendium('skills', [...campaign.compendium.skills, newSkill]);
                setSkillQuery('');
              }}/>
          )}
        </div>

        <div className="space-y-1.5 overflow-y-auto pr-1 flex-1">
          <div className="codex-skill-search"><input type="search" aria-label="Buscar perícia ou resistência" className="rpg-input w-full" placeholder="Buscar perícia ou resistência…" value={skillQuery} onChange={e => setSkillQuery(e.target.value)}/>
            <select className="rpg-input" aria-label="Tipo de teste" value={skillScope} onChange={e => setSkillScope(e.target.value)}><option value="all">Todos os testes</option><option value="skill">Perícias</option><option value="save">Resistências</option></select></div>
          {!matchingSkills.length && <p role="status">Nenhuma perícia encontrada.</p>}
          {matchingSkills.map((sk) => !canEdit ? <article key={sk.id} className="codex-definition">
            <strong>{sk.name}</strong><small>{campaign.compendium.attributes.find(a => a.id === sk.defaultAttributeId)?.name} · {sk.isSavingThrow ? 'Resistência' : 'Perícia'}</small>
            {sk.description && <p>{sk.description}</p>}
          </article> : (
            <details key={sk.id} className="rule-editor-row">
              <summary><strong>{sk.name}</strong><small>{(campaign.compendium.attributes.find(a => a.id === sk.defaultAttributeId)?.shortName || '') + (sk.isSavingThrow ? ' · Resistência' : ' · Perícia')}</small></summary>
              <div
              
              className="flex items-center gap-2 p-1.5 rounded border text-xs"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <input
                disabled={!canEdit}
                type="text"
                aria-label="Nome" value={sk.name}
                onChange={(e) =>
                  updateCompendium(
                    'skills',
                    campaign.compendium.skills.map((s) =>
                      s.id === sk.id ? { ...s, name: e.target.value } : s
                    )
                  )
                }
                className="rpg-input flex-1 py-1"
              />
              <select
                disabled={!canEdit}
                aria-label="Atributo do teste" value={sk.defaultAttributeId}
                onChange={(e) =>
                  updateCompendium(
                    'skills',
                    campaign.compendium.skills.map((s) =>
                      s.id === sk.id ? { ...s, defaultAttributeId: e.target.value } : s
                    )
                  )
                }
                className="rpg-input w-20 py-1"
              >
                {campaign.compendium.attributes.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.shortName}
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-1 cursor-pointer shrink-0">
                <input
                  disabled={!canEdit}
                  type="checkbox"
                  checked={Boolean(sk.isSavingThrow)}
                  onChange={(e) =>
                    updateCompendium(
                      'skills',
                      campaign.compendium.skills.map((s) =>
                        s.id === sk.id ? { ...s, isSavingThrow: e.target.checked } : s
                      )
                    )
                  }
                  className="accent-amber-500"
                />
                <span className="text-[10px]">Resistência</span>
              </label>
              {canEdit && (
                <button
                  onClick={() =>
                    updateCompendium(
                      'skills',
                      campaign.compendium.skills.filter((s) => s.id !== sk.id)
                    )
                  }
                  aria-label={'Excluir ' + sk.name} className="text-red-400 p-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              </div>
              <label>Descrição<textarea className="rpg-input w-full" rows={2} value={sk.description || ''} onChange={e => updateCompendium('skills', campaign.compendium.skills.map(row => row.id === sk.id ? { ...row, description: e.target.value } : row))}/></label>
            </details>
          ))}
        </div>
      </div>}
      {chapter === 'rule-users' && <div id="rule-users" tabIndex={-1} className="rpg-card rounded-xl p-4 space-y-3">
        <div>
          <h3 className="font-display font-bold text-sm text-amber-300"><Users size={17} aria-hidden="true" />
            Criação de Personagens &amp; Progressão de Atributos
          </h3>
          <p className="text-[11px] opacity-75">
            Configure quantos pontos iniciais de atributo (base 10, faixa 0–20), quantas perícias treinadas e quantos pontos de atributo os heróis ganham ao subir de nível. Pode ser alterado a qualquer momento.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1">
            <span className="block text-[11px] opacity-80">Pontos Iniciais de Atributo</span>
            <input
              disabled={!canEdit}
              type="number"
              min={0}
              max={100}
              value={campaign.settings.attributePointBudget ?? 15}
              onChange={(e) =>
                updateCampaign((prev) => ({
                  ...prev,
                  settings: {
                    ...prev.settings,
                    attributePointBudget: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                  },
                }))
              }
              className="rpg-input w-full font-mono-dice"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-[11px] opacity-80">Máx. Perícias Treinadas</span>
            <input
              disabled={!canEdit}
              type="number"
              min={0}
              max={30}
              value={campaign.settings.maxTrainedSkills ?? 4}
              onChange={(e) =>
                updateCampaign((prev) => ({
                  ...prev,
                  settings: {
                    ...prev.settings,
                    maxTrainedSkills: Math.max(0, Math.min(30, Number(e.target.value) || 0)),
                  },
                }))
              }
              className="rpg-input w-full font-mono-dice"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-[11px] opacity-80">Pontos de Atributo Ganhos</span>
            <input
              disabled={!canEdit}
              type="number"
              min={0}
              max={20}
              value={campaign.settings.attributePointsPerGain ?? 2}
              onChange={(e) =>
                updateCampaign((prev) => ({
                  ...prev,
                  settings: {
                    ...prev.settings,
                    attributePointsPerGain: Math.max(0, Math.min(20, Number(e.target.value) || 0)),
                    attributePointsEveryLevels: prev.settings.attributePointsEveryLevels ?? 4,
                  },
                }))
              }
              className="rpg-input w-full font-mono-dice"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-[11px] opacity-80">A Cada Quantos Níveis</span>
            <input
              disabled={!canEdit}
              type="number"
              min={1}
              max={20}
              value={campaign.settings.attributePointsEveryLevels ?? 4}
              onChange={(e) =>
                updateCampaign((prev) => ({
                  ...prev,
                  settings: {
                    ...prev.settings,
                    attributePointsPerGain: prev.settings.attributePointsPerGain ?? 2,
                    attributePointsEveryLevels: Math.max(1, Math.min(20, Number(e.target.value) || 1)),
                  },
                }))
              }
              className="rpg-input w-full font-mono-dice"
            />
          </label>
        </div>
        <div className="text-[11px] text-amber-200/80">
          {(campaign.settings.attributePointsPerGain ?? 2) <= 0
            ? 'Ganho automático de pontos de atributo ao subir de nível está desativado (0 pts).'
            : (campaign.settings.attributePointsEveryLevels ?? 4) === 1
              ? `Heróis ganham +${campaign.settings.attributePointsPerGain ?? 2} ponto(s) de atributo em TODOS os níveis (Nv 2, 3, 4...).`
              : `Heróis ganham +${campaign.settings.attributePointsPerGain ?? 2} ponto(s) de atributo a cada ${campaign.settings.attributePointsEveryLevels ?? 4} níveis.`}
        </div>
      </div>}
      {chapter === 'rule-heart' && <div id="rule-heart" tabIndex={-1} className="rpg-card rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-bold text-sm text-amber-300"><Heart size={17} aria-hidden="true" />
              Barras de Recurso Customizadas (Ex: Estamina, Ki, Sanidade, Fúria)
            </h3>
            <p className="text-[11px] opacity-75">
              Crie ou exclua barras de recurso extras além de Vida (PV) e {campaign.settings.resourceName} ({campaign.settings.resourceShort}). Elas aparecem na Ficha dos heróis e podem ser gastas ao conjurar habilidades!
            </p>
          </div>
          {canEdit && (
            <CreateEntry label="Novo recurso" onCreate={(name) => {
                const resource = { id: 'res-' + Date.now(), name, shortName: name.slice(0, 3).toUpperCase(), color: '#22c55e', baseMax: 20, perLevel: 5, resetOn: 'short' as const };
                updateCompendium('customResources', [...(campaign.compendium.customResources || []), resource]);
              }}/>
          )}
        </div>

        {(campaign.compendium.customResources || []).length === 0 ? (
          <div className="text-[11px] opacity-65 italic">
            Nenhum recurso extra criado ainda (Vida e {campaign.settings.resourceName} já estão ativos por padrão).
          </div>
        ) : (
          <div className="space-y-2 text-xs">
            {(campaign.compendium.customResources || []).map((res) => {
              const patchRes = (partial: Partial<typeof res>) =>
                updateCompendium(
                  'customResources',
                  (campaign.compendium.customResources || []).map((r) =>
                    r.id === res.id ? { ...r, ...partial } : r
                  )
                );
              return (
                <div
                  key={res.id}
                  className="rpg-socket rounded-lg p-2.5 grid grid-cols-2 sm:grid-cols-12 gap-2 items-center"
                >
                  <input
                    disabled={!canEdit}
                    type="color"
                    value={res.color}
                    onChange={(e) => patchRes({ color: e.target.value })}
                    className="w-7 h-7 rounded bg-transparent border border-white/20 cursor-pointer sm:col-span-1"
                    title="Cor da barra"
                  />
                  <input
                    disabled={!canEdit}
                    value={res.name}
                    onChange={(e) => patchRes({ name: e.target.value })}
                    placeholder="Nome (ex: Estamina)"
                    className="rpg-input py-1 sm:col-span-3 font-semibold"
                  />
                  <input
                    disabled={!canEdit}
                    maxLength={6}
                    value={res.shortName}
                    onChange={(e) => patchRes({ shortName: e.target.value.toUpperCase() })}
                    placeholder="Sigla"
                    className="rpg-input py-1 sm:col-span-1 text-center font-mono-dice"
                  />
                  <div className="sm:col-span-2 flex items-center gap-1">
                    <span className="text-[10px] opacity-70">Base:</span>
                    <input
                      disabled={!canEdit}
                      type="number"
                      min={1}
                      value={res.baseMax}
                      onChange={(e) => patchRes({ baseMax: Math.max(1, Number(e.target.value) || 1) })}
                      className="rpg-input w-full py-1 text-center font-mono-dice"
                    />
                  </div>
                  <div className="sm:col-span-2 flex items-center gap-1">
                    <span className="text-[10px] opacity-70">+Nv:</span>
                    <input
                      disabled={!canEdit}
                      type="number"
                      min={0}
                      value={res.perLevel}
                      onChange={(e) => patchRes({ perLevel: Math.max(0, Number(e.target.value) || 0) })}
                      className="rpg-input w-full py-1 text-center font-mono-dice"
                    />
                  </div>
                  <select
                    disabled={!canEdit}
                    value={res.resetOn}
                    onChange={(e) =>
                      patchRes({ resetOn: e.target.value as 'short' | 'long' | 'manual' })
                    }
                    className="rpg-input py-1 sm:col-span-2 text-[11px]"
                  >
                    <option value="short">Desc. Curto</option>
                    <option value="long">Desc. Longo</option>
                    <option value="manual">Manual</option>
                  </select>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() =>
                        updateCompendium(
                          'customResources',
                          (campaign.compendium.customResources || []).filter((r) => r.id !== res.id)
                        )
                      }
                      className="text-red-400 hover:bg-red-950/60 p-1 rounded cursor-pointer justify-self-end sm:col-span-1"
                      title="Excluir recurso"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>}
      {chapter === 'rule-sparkles' && <div id="rule-sparkles" tabIndex={-1} className="rpg-card rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-bold text-sm text-amber-300"><Sparkles size={17} aria-hidden="true" />
              Progressão de XP por Nível (Level Up Automático)
            </h3>
            <p className="text-[11px] opacity-75">
              Defina o XP acumulado necessário para atingir cada nível. Quando um herói ultrapassar o limite, ele sobe de nível automaticamente.
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() =>
                updateCampaign((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, xpThresholds: [...DEFAULT_XP_THRESHOLDS] },
                }))
              }
              className="rpg-card px-2.5 py-1 rounded text-[11px] cursor-pointer hover:border-amber-400/60"
            >
              Restaurar D&amp;D 5e
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2 text-xs">
          {getXpThresholds(campaign.settings.xpThresholds)
            .slice(1)
            .map((reqXp, idx) => {
              const lv = idx + 2;
              return (
                <div key={lv} className="rpg-socket rounded p-2 flex items-center justify-between gap-1.5">
                  <span className="font-display font-bold text-[11px] text-amber-200 shrink-0">
                    Nv {lv}
                  </span>
                  <input
                    disabled={!canEdit}
                    type="number"
                    min={0}
                    value={reqXp}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value) || 0);
                      const current = [...getXpThresholds(campaign.settings.xpThresholds)];
                      current[lv - 1] = val;
                      updateCampaign((prev) => ({
                        ...prev,
                        settings: { ...prev.settings, xpThresholds: current },
                      }));
                    }}
                    className="rpg-input w-20 py-0.5 px-1.5 text-right font-mono-dice text-[11px]"
                  />
                </div>
              );
            })}
        </div>
      </div>}
    </section>
  </div>;
}
