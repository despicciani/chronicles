export type DeploymentSource={monsterId:string}|{encounterId:string};
export function openDeployment(source?:DeploymentSource){
  window.dispatchEvent(new CustomEvent('vigilia:deploy',{detail:source}));
}
