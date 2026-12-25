// Uma peça que falha não leva a página atrás: fecha-se, avisa e o resto continua.
import { Component, type ReactNode } from 'react';
import { t } from '../lib/i18n';
import { renew } from '../lib/renew';
import { toast } from './toast';

export class Guard extends Component<{ children: ReactNode; /** Fecha o que falhou, para se poder abrir de novo. */ onFail?: () => void }, { bad: boolean }> {
  override state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  override componentDidCatch(e: unknown) { if (import.meta.env.DEV) console.error(e); if (renew(e)) return; toast(t('Isto não abriu, desculpa. Tenta outra vez.')); this.props.onFail?.(); if (this.props.onFail) this.setState({ bad: false }); }
  override render() { return this.state.bad ? null : this.props.children; }
}
