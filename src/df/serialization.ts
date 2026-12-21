// Matrix compression adapted from animated-java-df/src/systems/df/dfdata.ts (AGPL-3.0-or-later).
import { localize } from '../lang';
export function compressMatrix(columnMajor: readonly number[]): string {
  if (columnMajor.length !== 16 || !columnMajor.every(Number.isFinite)) {
    throw new Error(
      localize('error.df.serialization.animated_java_returned_an_invalid_transform_matrix'),
    );
  }
  const rowMajor = [
    columnMajor[0]!,
    columnMajor[4]!,
    columnMajor[8]!,
    columnMajor[12]!,
    columnMajor[1]!,
    columnMajor[5]!,
    columnMajor[9]!,
    columnMajor[13]!,
    columnMajor[2]!,
    columnMajor[6]!,
    columnMajor[10]!,
    columnMajor[14]!,
    columnMajor[3]!,
    columnMajor[7]!,
    columnMajor[11]!,
    columnMajor[15]!,
  ];
  return compressNumberList(rowMajor);
}

export function compressNumberList(rowMajor: readonly number[]): string {
  if (!rowMajor.every(Number.isFinite))
    throw new Error(
      localize('error.df.serialization.animated_java_returned_invalid_transform_coordinates'),
    );
  const symmetricModulo = (value: number, modulus: number) => {
    let remainder = value % modulus;
    if (remainder >= modulus / 2) remainder -= modulus;
    else if (remainder < -modulus / 2) remainder += modulus;
    return remainder;
  };
  return rowMajor
    .map((element) => {
      const value = Math.round(element * 1000);
      const x0 = symmetricModulo(value, 128);
      let remaining = (value - x0) / 128;
      const x1 = symmetricModulo(remaining, 128);
      remaining = (remaining - x1) / 128;
      const b2 = remaining + 64;
      if (b2 < 0 || b2 > 127)
        throw new Error(
          localize(
            'error.df.serialization.a_transform_exceeds_the_diamondfire_matrix_encoding_range',
          ),
        );
      return String.fromCharCode(x0 + 64, x1 + 64, b2);
    })
    .join('');
}

export function modifiedUtf8Length(value: string): number {
  let size = 0;
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    size += code >= 1 && code <= 0x7f ? 1 : code <= 0x7ff ? 2 : 3;
  }
  return size;
}

export function base64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64');
}
