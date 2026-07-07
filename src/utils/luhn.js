/**
 * Algoritmo de Luhn para validación de tarjetas
 * @param {string} val - El número de tarjeta a validar
 * @returns {boolean} - true si es válida, false si no
 */
export const checkLuhn = (val) => {
    // Si no hay valor o no es una cadena, no es válida
    if (!val) return false;

    // Eliminamos espacios o guiones que el usuario pueda haber escrito
    const cleanVal = val.replace(/\s+/g, '').replace(/-/g, '');
    
    let sum = 0;
    let shouldDouble = false;

    // Recorremos el número de derecha a izquierda
    for (let i = cleanVal.length - 1; i >= 0; i--) {
        let digit = parseInt(cleanVal.charAt(i));

        // Si el carácter no es un número, saltamos o devolvemos error
        if (isNaN(digit)) continue;

        if (shouldDouble) {
            // Multiplicamos por 2 cada segundo dígito
            digit *= 2;
            // Si el resultado es mayor a 9, sumamos los dígitos (o restamos 9, que es lo mismo)
            if (digit > 9) {
                digit -= 9;
            }
        }

        sum += digit;
        // Alternamos el booleano para el siguiente dígito
        shouldDouble = !shouldDouble;
    }

    // Una tarjeta es válida si el total de la suma es múltiplo de 10
    return (sum % 10) === 0;
};