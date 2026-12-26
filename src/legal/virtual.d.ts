declare module 'virtual:licencas' {
  const made: ReturnType<typeof import('../../scripts/licencas.mjs').licences>;
  export default made;
}
