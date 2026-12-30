// As letras que o Largo traz consigo, com quem as desenhou. O texto da licença vai junto delas, em public/fonts/LICENCAS.txt.
/** `file` é o começo do nome do ficheiro em public/fonts. Um teste confirma que não falta nenhuma. */
export const LETTERS: { name: string; file: string; by: string; url: string; use: string }[] = [
  { name: 'DM Sans', file: 'DMSans', by: 'Copyright 2014 The DM Sans Project Authors (https://github.com/googlefonts/dm-fonts)', url: 'https://github.com/googlefonts/dm-fonts', use: 'Textos' },
  { name: 'Fraunces', file: 'Fraunces-700Italic', by: 'Copyright 2018 The Fraunces Project Authors (https://github.com/undercasetype/Fraunces)', url: 'https://github.com/undercasetype/Fraunces', use: 'Assinatura da marca' },
  { name: 'Manrope', file: 'Manrope', by: 'Copyright 2018 The Manrope Project Authors (https://github.com/googlefonts/manrope)', url: 'https://github.com/googlefonts/manrope', use: 'Títulos' },
  { name: 'Barlow Condensed', file: 'BarlowCondensed-600', by: 'Copyright 2017 The Barlow Project Authors (https://github.com/jpt/barlow)', url: 'https://github.com/jpt/barlow', use: 'Relógios e textos das histórias' },
  { name: 'Anton', file: 'Anton', by: 'Copyright 2020 The Anton Project Authors (https://github.com/googlefonts/AntonFont.git)', url: 'https://github.com/googlefonts/AntonFont', use: 'Histórias' },
  { name: 'Bangers', file: 'Bangers', by: 'Copyright 2010 The Bangers Project Authors (https://github.com/googlefonts/bangers)', url: 'https://github.com/googlefonts/bangers', use: 'Histórias' },
  { name: 'Caveat', file: 'Caveat-700', by: 'Copyright 2014 The Caveat Project Authors (https://github.com/googlefonts/caveat)', url: 'https://github.com/googlefonts/caveat', use: 'Histórias' },
  { name: 'Courier Prime', file: 'CourierPrime-700', by: 'Copyright 2015 The Courier Prime Project Authors (https://github.com/quoteunquoteapps/CourierPrime)', url: 'https://github.com/quoteunquoteapps/CourierPrime', use: 'Histórias' },
  { name: 'Pacifico', file: 'Pacifico', by: 'Copyright 2018 The Pacifico Project Authors (https://github.com/googlefonts/Pacifico)', url: 'https://github.com/googlefonts/Pacifico', use: 'Histórias' },
  { name: 'Playfair Display', file: 'Playfair-700', by: 'Copyright 2017 The Playfair Display Project Authors (https://github.com/clauseggers/Playfair-Display), with Reserved Font Name "Playfair Display"', url: 'https://github.com/clauseggers/Playfair-Display', use: 'Histórias' },
];
/** Os textos das licenças vêm cortados aos 70 e tal caracteres e partiam-se a meio das frases no telemóvel. Junta essas linhas sem mexer nas palavras, nas listas nem nos parágrafos. */
export const flow = (text: string) => text.replace(/([^\n]{45,})\n(?:[ \t]*(?=[a-z](?![.)]))|(?!\s|[-*•(\d]|[A-Z][.)]|Copyright|$))/g, '$1 ');
