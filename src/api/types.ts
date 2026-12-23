export type Friendship = 'eu' | 'amigo' | 'recebido' | 'enviado' | 'nenhum';
export type Audience = 'publico' | 'amigos';
export type FeedScope = 'tudo' | 'amigos' | 'grupos';

export interface Person {
  id: string; name: string; bio: string; work?: string; city?: string; photo?: string;
  /** Tom de cinzento do avatar, de 0 (grafite) a 5 (claro). */
  tone: number; online: boolean; lastSeen: number; friendship: Friendship;
}
export interface Group { id: string; name: string; about: string; members: number; joined: boolean; tone: number }

export interface Comment { id: string; author: Person; text: string; at: number; likes: number; liked: boolean }
export interface PollOption { id: string; label: string; votes: number }
export interface Post {
  id: string; author: Person; group?: Pick<Group, 'id' | 'name'>; at: number; text: string; photo?: string;
  poll?: { options: PollOption[]; mine?: string }; audience: Audience;
  likes: number; liked: boolean; saved: boolean; comments: Comment[];
}
export interface Story { id: string; text: string; tone: number; at: number; seen: boolean }
export interface Reel { author: Person; stories: Story[]; seen: boolean }

export type Delivery = 'enviada' | 'entregue' | 'lida';
export interface Message { id: string; from: Person; mine: boolean; text: string; photo?: string; at: number; status: Delivery; liked: boolean }
export interface Chat { id: string; name: string; people: Person[]; isGroup: boolean; last?: Message; unread: number; typing?: Person }

export type NoticeKind = 'gosto' | 'comentario' | 'amizade' | 'aceite' | 'grupo' | 'mencao';
export interface Notice { id: string; kind: NoticeKind; who: Person; text: string; at: number; read: boolean; href: string }

export interface NewPost { text: string; photo?: string; options?: string[]; audience: Audience; groupId?: string }
export interface ProfileInput { name: string; bio: string; work: string; city: string; photo?: string; tone: number }
export interface SearchResult { people: Person[]; groups: Group[]; posts: Post[] }
export interface Page<T> { items: T[]; next?: number }
