export const TABLE_VERSION = '3.3.4-vigilia.193';
export const compatibleVersion = (version: unknown) => version === TABLE_VERSION;
export function versionMessage(host: unknown) {
  const label = typeof host === 'string' ? 'v' + host : 'uma versão anterior sem identificação';
  return 'Sua versão é v' + TABLE_VERSION + '. A mesa usa ' + label + '. Mestre e jogadores precisam abrir a mesma versão do Chronicles.';
}
