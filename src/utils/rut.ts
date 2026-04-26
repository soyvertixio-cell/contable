export const validateRut = (rut: string) => {
  if (!/^[0-9]+-[0-9kK]{1}$/.test(rut)) return false;
  const [body, cd] = rut.split("-");
  let sum = 0;
  let mul = 2;

  for (let i = body.length - 1; i >= 0; i--) {
    sum += parseInt(body.charAt(i), 10) * mul;
    mul = mul === 7 ? 2 : mul + 1;
  }

  const expected = 11 - (sum % 11);
  const v = expected === 11 ? "0" : expected === 10 ? "K" : expected.toString();
  return v.toUpperCase() === cd.toUpperCase();
};

export const formatRut = (val: string) => {
  const clean = val.replace(/[^0-9kK]/g, "").toUpperCase();
  if (clean.length > 1) {
    return clean.slice(0, -1) + "-" + clean.slice(-1);
  }
  return clean;
};

export const getRutErrorMessage = (value: string) => {
  if (!value) return "";
  if (!/^[0-9]+-[0-9kK]{1}$/.test(value)) {
    return "Formato inválido. Debe ser 12345678-9";
  }
  if (!validateRut(value)) {
    return "RUT inválido. Verifica el dígito verificador.";
  }
  return "";
};
