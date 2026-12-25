/** O símbolo da marca: um L cujo pé é a onda da calçada, e alguém no largo. */
export const Mark = ({ size = 36 }: { size?: number }) => (
  <svg data-marca viewBox="0 0 64 64" width={size} height={size} aria-hidden><rect width="64" height="64" rx="18" fill="#fff" /><path d="M15 11h11.500v26c4.200 2 7.800.9 11.700-1.100 4.100-2.100 7.900-2.600 11.800-.6v12.300c-3.900-2-7.700-1.500-11.800.6-5 2.600-8.700 3.800-13.700 3.800H15z" fill="#1f1b1c" /><circle cx="42.500" cy="19" r="7.500" fill="#2a5bea" /></svg>
);
