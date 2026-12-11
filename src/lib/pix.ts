/** Chaves Pix: tipos, validação/normalização (usada pela API) e formatação para exibir (usada pelo card).
 *  A chave é gravada no formato canônico do Pix — é ela que o botão "copiar" entrega. */

export const PIX_KEY_TYPES = ["CPF", "CNPJ", "PHONE", "EMAIL", "RANDOM"] as const;
export type PixKeyType = (typeof PIX_KEY_TYPES)[number];

export const PIX_TYPE_LABEL: Record<PixKeyType, string> = {
  CPF: "CPF",
  CNPJ: "CNPJ",
  PHONE: "Celular",
  EMAIL: "E-mail",
  RANDOM: "Aleatória",
};

export const PIX_TYPE_PLACEHOLDER: Record<PixKeyType, string> = {
  CPF: "000.000.000-00",
  CNPJ: "00.000.000/0000-00",
  PHONE: "(11) 91234-5678",
  EMAIL: "voce@email.com",
  RANDOM: "123e4567-e89b-12d3-a456-426614174000",
};

/** Máximo de chaves por morador em cada casa. */
export const PIX_MAX_KEYS_PER_MEMBER = 5;
export const PIX_LABEL_MAX = 40;

export function isPixKeyType(value: unknown): value is PixKeyType {
  return typeof value === "string" && (PIX_KEY_TYPES as readonly string[]).includes(value);
}

const onlyDigits = (s: string) => s.replace(/\D/g, "");

function validCpf(d: string): boolean {
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  for (const len of [9, 10]) {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i);
    const check = ((sum * 10) % 11) % 10;
    if (check !== Number(d[len])) return false;
  }
  return true;
}

function validCnpj(d: string): boolean {
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  for (const len of [12, 13]) {
    const weights = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(d[i]) * weights[i];
    const rest = sum % 11;
    const check = rest < 2 ? 0 : 11 - rest;
    if (check !== Number(d[len])) return false;
  }
  return true;
}

/** Valida e devolve a chave no formato canônico, ou uma mensagem de erro em pt-BR. */
export function normalizePixKey(type: PixKeyType, raw: string): { key: string } | { error: string } {
  const value = raw.trim();
  if (!value) return { error: "Informe a chave" };

  switch (type) {
    case "CPF": {
      const d = onlyDigits(value);
      return validCpf(d) ? { key: d } : { error: "CPF inválido" };
    }
    case "CNPJ": {
      const d = onlyDigits(value);
      return validCnpj(d) ? { key: d } : { error: "CNPJ inválido" };
    }
    case "PHONE": {
      let d = onlyDigits(value);
      // Aceita com ou sem o +55 na frente
      if (d.length === 13 && d.startsWith("55")) d = d.slice(2);
      // DDD (11–99) + celular de 9 dígitos começando com 9
      if (!/^[1-9][1-9]9\d{8}$/.test(d)) return { error: "Celular inválido — use DDD + número, ex. (11) 91234-5678" };
      return { key: `+55${d}` };
    }
    case "EMAIL": {
      const e = value.toLowerCase();
      if (e.length > 77 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return { error: "E-mail inválido" };
      return { key: e };
    }
    case "RANDOM": {
      const r = value.toLowerCase();
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(r)) {
        return { error: "Chave aleatória inválida — são 32 letras/números com hifens" };
      }
      return { key: r };
    }
  }
}

/** Formato legível para exibir (a cópia usa a chave canônica). */
export function formatPixKey(type: PixKeyType, key: string): string {
  switch (type) {
    case "CPF":
      return key.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
    case "CNPJ":
      return key.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
    case "PHONE":
      return key.replace(/^\+55(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3");
    default:
      return key;
  }
}
