// Where each typed character's star sits, in % of the sky square.

export type Point = { x: number; y: number };
type Field = "name" | "email" | "password";

const REGION: Record<Field, { x: [number, number]; y: [number, number] }> = {
  name: { x: [14, 86], y: [14, 56] },
  email: { x: [8, 92], y: [8, 92] },
  password: { x: [14, 86], y: [62, 90] },
};
const SALT: Record<Field, number> = { name: 7, email: 29, password: 53 };

function hash(n: number) {
  n = n ^ 61 ^ (n >>> 16);
  n = n + (n << 3);
  n = n ^ (n >>> 4);
  n = Math.imul(n, 0x27d4eb2d);
  n = n ^ (n >>> 15);
  return n >>> 0;
}

function place(field: Field, code: number, index: number): Point {
  const { x, y } = REGION[field];
  const salt = SALT[field];
  const within = ([from, to]: [number, number], h: number) =>
    from + (h % ((to - from) * 10)) / 10;
  return {
    x: within(x, hash(code * 31 + index * 977 + salt)),
    y: within(y, hash(code * 17 + index * 613 + salt * 3)),
  };
}

/** Name and email stars depend on the letters, so the same name redraws the same shape. */
export function textStars(field: "name" | "email", value: string) {
  return Array.from(value).flatMap((ch, i) =>
    /\s/.test(ch)
      ? []
      : [{ key: `${field}-${i}-${ch}`, ...place(field, ch.charCodeAt(0), i) }],
  );
}

/**
 * Password stars take only the length, never the characters, so the picture on screen can't
 * give the password away.
 */
export function passwordStars(length: number) {
  return Array.from({ length }, (_, i) => place("password", 42, i));
}
