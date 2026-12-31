import { as, audit, ban, changed, need, person, read, write, type Ctx } from './ctx';
import { canConfirm, type Approval } from './duas';
import { memorial } from './memorial';
import { people } from './people';
import { bool, id, none, obj } from './schema';
import { staffAdminOps } from './staffAdmin';

const RUN: Record<string, (x: Ctx, i: never) => unknown> = { setRole: people.setRole.run, setStaffRoles: staffAdminOps.setStaffRoles.run, inviteStaff: staffAdminOps.inviteStaff.run, saveStaffRole: staffAdminOps.saveStaffRole.run, decideMemorial: memorial.decideMemorial.run };
const open = (x: Ctx) => (x.env.approvals?.all() ?? []).filter((a) => { if (a.until > x.now) return true; x.env.approvals!.del(a.id); return false; });
const may = (x: Ctx, a: Approval) => a.by !== x.me && a.target !== x.me && canConfirm(x, x.me);
export const approvalOps = {
  getApprovals: read('mod', none, (x) => { if (x.db.users.get(x.me)?.role !== 'admin') ban('Só a administração confirma isto.'); return open(x).sort((a, b) => a.at - b.at).map((a) => ({ id: a.id, what: a.what, by: person(x, a.by), ...(x.db.users.has(a.target) && { target: person(x, a.target) }), at: a.at, until: a.until, mine: a.by === x.me, may: may(x, a) })); }),
  decideApproval: write('mod', obj({ id, on: bool }), (x, i) => {
    const a = need(open(x).find((k) => k.id === i.id), 'Este pedido já não está à espera.');
    if (!i.on) { if (a.by !== x.me && !may(x, a)) ban('Não podes decidir este pedido.'); x.env.approvals!.del(a.id); audit(x, `${a.by === x.me ? 'Desistiu de' : 'Recusou'}: ${a.what}`, a.target); changed(x, [x.me, a.by], 'mod'); return; }
    if (!may(x, a)) ban('Tem de ser outra pessoa da administração a confirmar.');
    const run = need(RUN[a.op]); if (!canConfirm(x, a.by) && a.op !== 'decideMemorial') ban('Quem propôs já não administra o Lusorae.');
    // Corre como quem propôs, com todas as verificações outra vez: o mundo pode ter mudado entretanto.
    run({ ...as(x, a.by), approvedBy: x.me }, JSON.parse(a.input) as never);
    x.env.approvals!.del(a.id); audit(x, `Confirmou: ${a.what}`, a.target); changed(x, [x.me, a.by], 'mod', 'people');
  }),
};
