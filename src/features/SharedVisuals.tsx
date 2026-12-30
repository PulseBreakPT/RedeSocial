import { useState } from 'react';
import { Gallery, type Shown } from '../ui/media';
import { Chips, Stack, Text } from '../ui/kit';
import { t } from '../lib/i18n';
type Filter='todos'|'foto'|'video';
export function SharedVisuals({media,error}:{media:Shown[]|undefined;error?:boolean}){
  const [filter,setFilter]=useState<Filter>('todos');
  if(error||!media)return <div role={error?'alert':'status'}><Text kind="muted">{error?t('Não foi possível carregar os conteúdos partilhados.'):t('A carregar conteúdos partilhados…')}</Text></div>;
  if(!media.length)return <Text kind="muted">{t('Ainda não há nada.')}</Text>;
  const shown=filter==='todos'?media:media.filter(m=>m.kind===filter);
  return <Stack gap={8}><Chips label={t('Tipo de multimédia partilhada')} options={ [['todos',t('Todos')],['foto',t('Fotografias')],['video',t('Vídeos')]] } value={filter} onChange={setFilter}/><Text kind="small">{t('Até aos 60 conteúdos mais recentes.')}</Text>{shown.length?<Gallery media={shown}/>:<div role="status"><Text kind="muted">{t(filter==='video'?'Não há vídeos nos conteúdos recentes.':'Não há fotografias nos conteúdos recentes.')}</Text></div>}</Stack>;
}
