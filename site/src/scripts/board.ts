/** The letters of a station's board, five dots wide and seven tall. Each number is a column, read from the top. */
const LETTERS: Record<string, string> = {
  A: '7e1111117e', B: '7f49494936', C: '3e41414122', D: '7f4141413e', E: '7f49494941', F: '7f09090901', G: '3e41415173',
  H: '7f0808087f', I: '00417f4100', J: '2040413f01', K: '7f08142241', L: '7f40404040', M: '7f021c027f', N: '7f0408107f',
  O: '3e4141413e', P: '7f09090906', Q: '3e4151215e', R: '7f09192946', S: '2649494932', T: '03017f0103', U: '3f4040403f',
  V: '1f2040201f', W: '3f4038403f', X: '6314081463', Y: '0304780403', Z: '6159494d43', '0': '3e5149453e', '1': '00427f4000',
  '2': '7249494946', '3': '2141494d33', '4': '1814127f10', '5': '2745454539', '6': '3c4a494931', '7': '4121110907',
  '8': '3649494936', '9': '464949291e', '.': '0000606000',
};
export const WIDE = 6;

/** Which dots are lit, as columns and rows from the top left. */
export function lit(text: string): [column: number, row: number][] {
  return [...text].flatMap((letter, i) => {
    const columns = (LETTERS[letter] ?? '').match(/../g) ?? [];
    return columns.flatMap((column, x) =>
      Array.from({ length: 7 }, (_, y) => y).filter((y) => (parseInt(column, 16) >> y) & 1).map((y): [number, number] => [i * WIDE + x, y]),
    );
  });
}
