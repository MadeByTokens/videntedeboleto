
import { describe, it, expect } from 'vitest';
import { 
    modulo10, 
    modulo11, 
    calculateDate,
    parseBoletoBancario
} from './boleto';

describe('Boleto Logic', () => {
    
    describe('modulo10', () => {
        it('should calculate correct DV for "21"', () => {
            expect(modulo10('21')).toBe(6);
        });

        it('should handle numbers > 9 in multiplication', () => {
            // '9' * 2 = 18 -> 1+8=9
            expect(modulo10('9')).toBe(1); // (10-9)%10 = 1
        });
    });

    describe('modulo11', () => {
        it('should calculate correct DV', () => {
            // '9' * 2 = 18. 18 % 11 = 7. 11 - 7 = 4.
            expect(modulo11('9')).toBe(4);
        });
    });

    describe('calculateDate', () => {
        it('should return null for factor 0', () => {
            expect(calculateDate('0000')).toBe(null);
        });
        
        it('should handle factor 1000 as belonging to new cycle (2025)', () => {
             // Logic in code assumes factors < 2024 year equivalent are new cycle
             const date = calculateDate('1000');
             expect(date).toBeInstanceOf(Date);
             expect(date.toISOString().slice(0, 10)).toBe('2025-02-22');
        });
    });

    describe('parseBoletoBancario', () => {
        it('should reject invalid DV', () => {
            // "1" followed by 46 "0"s.
            // Block 1: 100000000. DV provided: 0.
            // Mod10(100000000):
            // '0'*2... '1'*2 = 2. 
            // Sum=2. Resto=2. DV= (10-2)%10 = 8.
            // 8 != 0 -> should be invalid.
            const invalidLine = '1' + '0'.repeat(46);
            const result = parseBoletoBancario(invalidLine);
            expect(result.status).toBe('invalid');
        });
    });

});
