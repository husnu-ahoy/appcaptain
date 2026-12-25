/** Aramada harf farkını siler: "Duş", "DUŞ" ve "dus" aynı olur. */
export const fold = (s: string) =>
  s
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
