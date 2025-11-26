/**
 * Mapeamento de nomes de insetos do inglês para português
 */
export const insectNameMap: Record<string, string> = {
  ants: "Formigas",
  bees: "Abelhas",
  beetle: "Besouro",
  catterpillar: "Lagarta",
  earthworms: "Minhocas",
  earwig: "Tesourinha",
  grasshopper: "Gafanhoto",
  moth: "Mariposa",
  slug: "Lesma",
  snail: "Caracol",
  wasp: "Vespa",
  weevil: "Gorgulho",
};

/**
 * Traduz um nome de inseto do inglês para português
 */
export function translateInsectName(englishName: string): string {
  return insectNameMap[englishName] || englishName;
}

/**
 * Retorna a lista de nomes de insetos em português
 */
export function getPortugueseInsectNames(): string[] {
  return Object.values(insectNameMap);
}

/**
 * Retorna a lista de nomes de insetos em inglês
 */
export function getEnglishInsectNames(): string[] {
  return Object.keys(insectNameMap);
}
