/*
 * When an edition was made, only where a page says so. Label dates come from dealer guides that
 * differ by a few years, so they read "about". Key: brand|edition name in brands.ts.
 */
const NIKE = 'https://www.underpriced.app/tools/vintage-nike-tags', TABS = 'https://www.levistrauss.com/2017/03/01/levis-tabs/';
const W = 'https://en.wikipedia.org/wiki/';
export const YEARS: Record<string, [string, string]> = {
  "Levi's|Big E, before 1971": ['before 1971', 'https://levistrauss.com/2015/08/17/3-ways-to-identify-vintage-levis-jeans'],
  "Levi's|Redline selvedge 501": ['until about 1985', 'https://www.heddels.com/2016/11/vintage-levis-501-jeans-the-ultimate-collectors-guide/'],
  "Levi's|501 Made in USA": ['until about 2003', `${W}Levi_Strauss_%26_Co.`],
  "Levi's|SilverTab": ['from 1988', TABS],
  'Wrangler|Blue Bell era jacket': ['about 1947 to 1965', 'https://www.underpriced.app/tools/vintage-wrangler-tags'],
  'Wrangler|Made in USA 13MWZ': ['until about 2005', 'https://www.underpriced.app/tools/vintage-wrangler-tags'],
  'Nike|Orange swoosh or pinwheel, 1970s': ['about 1976 to 1983', NIKE],
  'Nike|Blue tag, 1980s': ['about 1983 to 1988', NIKE],
  'Nike|Grey tag, 1987 to 94': ['about 1987 to 1995', NIKE],
  'Champion|Running man or 1970s bar tag': ['bar tag about 1969 to 1983', 'https://www.underpriced.app/tools/vintage-champion-tags'],
  'Adidas|West Germany or Ventex France': ['1990 or earlier for West Germany', 'https://www.underpriced.app/tools/vintage-adidas-tags'],
  'The North Face|1990s Nuptse or Mountain Jacket': ['Nuptse from 1992', 'https://www.thenorthface.com/en-gb/our-icons/nuptse'],
  'Polo Ralph Lauren|Stadium, Snow Beach or P-Wing': ['Stadium 1992, Snow Beach 1993', 'https://www.ralphlauren.com/rlmag/the-story-of-polo-sport.html'],
  'Polo Ralph Lauren|RRL': ['from 1993', `${W}Ralph_Lauren_Corporation`],
  'Dr. Martens|Made in England': ['mostly before 2003', `${W}Dr._Martens`],
  'Converse|Black-heel Chuck Taylor, USA': ['until 2001 for USA pairs', `${W}Converse_(brand)`],
  'Helmut Lang|Made in Italy, before 2005': ['until January 2005', `${W}Helmut_Lang_(fashion_brand)`],
  'A Bathing Ape|Nigo-era tee or jacket': ['until 2013, when Nigo left', `${W}A_Bathing_Ape`],
};
