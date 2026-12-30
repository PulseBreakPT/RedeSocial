// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {SharedVisuals} from './SharedVisuals';
import type {Shown} from '../ui/media';
vi.mock('../ui/media',()=>({Gallery:({media}:{media:Shown[]})=><ul aria-label="Galeria fictícia">{media.map(m=><li key={m.id}>{m.id}</li>)}</ul>}));
afterEach(cleanup);
const photos:Shown[]=[{id:'foto-recente',kind:'foto'},{id:'video-recente',kind:'video'},{id:'foto-anterior',kind:'foto'}];
describe('galeria partilhada',()=>{
 it('permite ver só fotografias ou só vídeos, preservando a sequência recebida',()=>{
  render(<SharedVisuals media={photos}/>);
  const ids=()=>screen.getAllByRole('listitem').map(x=>x.textContent);
  expect(ids()).toEqual(['foto-recente','video-recente','foto-anterior']);
  fireEvent.click(screen.getByRole('button',{name:'Vídeos'}));expect(ids()).toEqual(['video-recente']);
  expect(screen.getByRole('button',{name:'Vídeos'}).getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(screen.getByRole('button',{name:'Fotografias'}));expect(ids()).toEqual(['foto-recente','foto-anterior']);
  fireEvent.click(screen.getByRole('button',{name:'Todos'}));expect(ids()).toEqual(['foto-recente','video-recente','foto-anterior']);
 });
 it('distingue um filtro vazio da ausência de histórico e permite voltar',()=>{
  render(<SharedVisuals media={photos.filter(m=>m.kind==='foto')}/>);
  fireEvent.click(screen.getByRole('button',{name:'Vídeos'}));
  expect(screen.getByText('Não há vídeos nos conteúdos recentes.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'Todos'}));expect(screen.getAllByRole('listitem')).toHaveLength(2);
 });
 it('não confunde carregamento ou erro com ausência de conteúdos',()=>{
  const {rerender}=render(<SharedVisuals media={undefined}/>);
  expect(screen.getByRole('status').textContent).toContain('A carregar');
  rerender(<SharedVisuals media={undefined} error/>);
  expect(screen.getByRole('alert').textContent).toContain('Não foi possível');
  rerender(<SharedVisuals media={[]}/>);
  expect(screen.getByText('Ainda não há nada.')).toBeTruthy();
 });
 it('retira resultados antigos quando a resposta autorizada deixa de os conter',()=>{
  const {rerender}=render(<SharedVisuals media={photos}/>);
  fireEvent.click(screen.getByRole('button',{name:'Vídeos'}));
  rerender(<SharedVisuals media={photos.filter(m=>m.kind==='foto')}/>);
  expect(screen.queryByText('video-recente')).toBeNull();
  expect(screen.getByText('Não há vídeos nos conteúdos recentes.')).toBeTruthy();
 });
 it('oculta mídia em cache após falha de revalidação e preserva filtro ao recuperar',()=>{
  const {rerender}=render(<SharedVisuals media={photos}/>);
  fireEvent.click(screen.getByRole('button',{name:'Vídeos'}));
  expect(screen.getByText('video-recente')).toBeTruthy();
  rerender(<SharedVisuals media={photos} error/>);
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(screen.queryByRole('list',{name:'Galeria fictícia'})).toBeNull();
  rerender(<SharedVisuals media={photos}/>);
  expect(screen.getByRole('button',{name:'Vídeos'}).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getAllByRole('listitem').map(x=>x.textContent)).toEqual(['video-recente']);
 });
});
