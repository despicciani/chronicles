import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { SheetRolls } from '../src/components/sheet/SheetRolls';

export async function checkSheetRolls(check: (pass: boolean, label: string) => void) {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const rolls: string[][] = [];
  const training: string[] = [];
  const resistance = { id: 'res', name: 'Reflexos', defaultAttributeId: 'des', isSavingThrow: true };
  const skill = { id: 'skill', name: 'Acrobacia', defaultAttributeId: 'des' };
  const stat = { total: -1, trained: false, isSavingThrow: false, attrShort: 'DES', diceBonuses: ['1d4'], breakdown: [] };
  function render(canTrain: boolean) {
    root.render(<SheetRolls skills={[resistance, skill]} favorites={[]} computed={{
      res: { ...stat, isSavingThrow: true }, skill: stat,
    }} canTrain={canTrain} onTrain={id => training.push(id)} onFavorite={() => {}}
    onRoll={(name, formula) => rolls.push([name, formula])} />);
  }
  try {
    await act(async () => render(true));
    host.querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
    check(training[0] === 'res' && !rolls.length, 'changing save proficiency does not roll dice');
    await act(async () => render(false));
    check(!host.querySelector('input[type=checkbox]'), 'players can roll from the sheet without editing proficiency');
    host.querySelectorAll<HTMLButtonElement>('.roll-command').forEach(button => button.click());
    check(rolls[0]?.[0] === 'Salvaguarda: DES • Reflexos' && rolls[1]?.[0] === 'Perícia: Acrobacia'
      && rolls.every(([,formula]) => formula === '1d20 + -1 + 1d4'), 'both roll entries retain the signed modifier and bonus dice');
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
}
