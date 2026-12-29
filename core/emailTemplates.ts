/** Modelos transacionais de texto simples; o servidor acrescenta HTML sem rastreadores. */
export const welcomeSubject=(site:string)=>`Bem-vindo ao ${site}`;
export const welcomeEmail=(site:string,origin:string)=>({subject:welcomeSubject(site),body:`O teu email está confirmado. Bem-vindo ao ${site}!

Aqui podes conviver, conhecer pessoas e participar em comunidades, ao teu ritmo. Tu decides o que partilhas e com quem.

Antes de começares, revê as tuas escolhas de privacidade.
${origin}/definicoes/privacidade

Conhece as regras da comunidade.
${origin}/regras

Se precisares de ajuda, estamos aqui.
${origin}/ajuda

Nunca partilhes a palavra-passe nem os códigos de verificação. Se não esperavas esta mensagem, não respondas com dados pessoais.`});
export const verificationSubject=(site:string,purpose:string)=>`${purpose==='recuperar'?'Código para recuperar a palavra-passe':purpose==='entrar'?'Código para entrares na tua conta':purpose.startsWith('contacto-alteracao:')?'Confirma o novo contacto':'Confirma o teu email'} | ${site}`;
export function verificationEmail(site:string,purpose:string,code:string) {
 const line=purpose==='recuperar'?'Recebemos um pedido para recuperares a palavra-passe. Introduz este código no ecrã de recuperação para escolheres uma nova.':purpose==='entrar'?'Foi pedida uma entrada por código. Introduz este código no ecrã de início de sessão.':purpose.startsWith('contacto-alteracao:')?'Foi pedida uma alteração de contacto na tua conta. Introduz este código no ecrã de confirmação.':'Confirma o teu endereço de email introduzindo este código no ecrã de confirmação.';
 return {subject:verificationSubject(site,purpose),body:`${line}

Código: ${code}

O código é de utilização única e vale durante 10 minutos. Nunca o partilhes: a equipa do ${site} nunca te pede este código ou a tua palavra-passe.

Se não fizeste este pedido, ignora esta mensagem. Não precisas de responder nem de carregar em ligações.`};
}
export function newDeviceEmail(site:string,origin:string,device:string){
 return {subject:`Nova entrada na tua conta ${site}`,body:`Foi iniciada uma sessão na tua conta a partir de um dispositivo ou navegador que não reconhecemos como habitual.

Dispositivo: ${device}

Se foste tu, não precisas de fazer nada.

Se não foste tu, muda a palavra-passe e termina as outras sessões nas definições de segurança.
${origin}/definicoes/seguranca

Se não conseguires entrar, contacta o suporte por um canal oficial. Nunca partilhes palavras-passe nem códigos.`};
}
export function credentialEmail(site:string,origin:string,title:string){
 const event=title==='Pedido de alteração de email'?'Foi pedido um novo endereço de email para a tua conta. Este aviso não significa que a alteração esteja concluída.':title==='Email da conta alterado'?'O endereço de email associado à tua conta foi alterado.':title==='Recuperação da palavra-passe concluída'?'A recuperação da palavra-passe foi concluída e a palavra-passe anterior deixou de dar acesso à conta.':'A palavra-passe da tua conta foi alterada.';
 return {subject:title,body:`${event}

Se reconheces esta ação, não precisas de fazer nada.

Se não foste tu, muda a palavra-passe e termina as outras sessões nas definições de segurança do ${site}.
${origin}/definicoes/seguranca

Se não conseguires entrar, contacta o suporte por um canal oficial. Nunca partilhes palavras-passe nem códigos.`};
}
export const reportReceiptEmail=(origin:string,code:string)=>({subject:'Receção da tua denúncia',body:`Recebemos a tua denúncia. Obrigado por nos ajudares a proteger a comunidade.

A equipa vai analisá-la. Podes acompanhar o estado e fornecer informação adicional através da página Denunciar.
${origin}/denunciar

Código: ${code}

Guarda este código num local privado. Não o partilhes; permite consultar o teu processo. A receção da denúncia não confirma uma infração ou uma decisão.`});
export const reportDecisionEmail=(measure:boolean)=>({subject:'Há uma decisão sobre a tua denúncia',body:`${measure?'A equipa analisou a tua denúncia e tomou medidas. Obrigado por avisares.':'A equipa analisou a tua denúncia e não aplicou uma medida.'}

Consulta a decisão e a respetiva fundamentação na página Denunciar, usando o código que recebeste.

Quando não é aplicada uma medida, podes pedir revisão nessa página. Podes ainda recorrer às vias de reclamação à autoridade competente e recurso aos tribunais, conforme aplicável.

Não respondas com dados pessoais, provas ou códigos de acompanhamento.`});
/** Um email opcional não deve transportar autores, conteúdo, ID ou destino privado. */
export const activityEmail=(site:string,origin:string)=>({subject:`Tens atividade nova no ${site}`,body:`Há novidades à tua espera. Abre o ${site} para consultar as notificações e mensagens quando te for conveniente.

Ver notificações:
${origin}/notificacoes

Ver mensagens:
${origin}/mensagens

Recebes este email porque ativaste os avisos por email. Podes desligá-los nas definições de notificações.
${origin}/definicoes/avisos`});
/** O aviso reservado nunca contém identidade, caso, alegação ou evidência. */
export const reservedSafetyEmail=(origin:string)=>({subject:'Lusorae — ação reservada urgente',body:`Há trabalho prioritário a verificar no painel restrito do Lusorae.

Inicia sessão pela ligação habitual, consulta a moderação e a área de segurança, assume a tarefa e faz a avaliação humana sem demora.
${origin}/moderacao
${origin}/administracao?ver=seguranca

Se não estiveres disponível, assegura a passagem a outra pessoa autorizada.

Este aviso não confirma qualquer infração nem substitui a ação legalmente exigida. Não respondas com dados pessoais ou conteúdos sensíveis.`});
