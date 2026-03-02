class Encryptor {
  private static readonly map: Record<string, string> = {
    'a': 'M','b': '2','c': 'G','d': '-','e': '8','f': 'K','g': '=','h': 'W',
    'i': '[','j': '1','k': 'E','l': 'C','m': ']','n': 'S','o': '0','p': '4',
    'q': '9','r': 'I','s': '\\','t': '7','u': ';','v': '3','w': ':','x': 'o',
    'y': ',','z': '}','A': 'U','B': '/','C': '5','D': '.','E': 'g','F': 'i',
    'G': '{','H': '|','I': '6','J': 'O','K': '<','L': 'q','M': 'x','N': '+',
    'O': 'Q','P': 'e','Q': '_','R': ')','S': '(','T': '*','U': '&','V': 'k',
    'W': '^','X': 'B','Y': '%','Z': 'c','1': '$','2': 'v','3': '#','4': '@',
    '5': 'a','6': '!','7': 'm','8': 's','9': 'Z','0': 'w',' ': ' ','!': 't',
    '@': 'b','#': 'F','$': 'V','%': 'Y','^': 'A','&': 'd','*': 'R','(': 'y',
    ')': 'X','_': 'J','+': 'u','{': 'T','}': 'f','|': 'H','[': 'n',']': 'D',
    '\\': 'j',':': 'P',';': 'p',',': 'N','.': 'r','/': 'L','<': 'l','>': 'z',
    '?': 'h','-': '~','ñ': 'ñ'
  };

  private static readonly reverseMap: Record<string, string> = Object.fromEntries(
    Object.entries(Encryptor.map).map(([k, v]) => [v, k])
  );

  // Standard encrypt method
  static encrypt(text: string): string {
    return text.split('').map(ch => this.map[ch] ?? ch).join('');
  }

  // Standard decrypt method
  static decrypt(text: string): string {
    return text.split('').map(ch => this.reverseMap[ch] ?? ch).join('');
  }

  // Smart decrypt with exemptions
  static smartDecrypt(value: string, columnName: string, exemptColumns: string[]): string {
    if (!value || value === 'null') return value;
    if (exemptColumns.includes(columnName)) return value;
    return value.split('').map(ch => this.reverseMap[ch] ?? ch).join('');
  }
}

export default Encryptor;
