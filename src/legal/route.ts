// O distribuidor só é carregado para as rotas públicas; o arranque das restantes páginas
// não precisa da tabela de módulos dos documentos, ajuda, licenças e denúncias.
export const openLegal = (path:string) => {
  switch(path) {
    case '/apagar-conta': return import('../pages/DeleteAccount');
    case '/denunciar': return import('../pages/Denounce');
    case '/ajuda': return import('../pages/Help');
    case '/licencas': return import('../pages/Licences');
    default: return import('../pages/Legal');
  }
};
