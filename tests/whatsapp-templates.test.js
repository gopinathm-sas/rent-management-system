const DEFAULT_WATER_BILL_TEMPLATE = `Hi {{tenantName}},

Water Bill - {{month}}
No of Ltrs - {{liters}}

Breakdown:
- Rent: {{rent}}
- Garbage Bill: {{garbage}}
- Water Bill: {{water}}

*Total Amount: {{total}}*{{upiSection}}`;

function buildUpiFooter(settings) {
    if (!settings || !settings.upiId) {
        return '\n\nPlease pay at the earliest.';
    }
    const payeePart = settings.payeeName ? ` (${settings.payeeName})` : '';
    const phonePart = settings.upiPhone ? `\n*GPay / PhonePe:* ${settings.upiPhone}` : '';
    const noteText = settings.paymentNote || 'Please share the payment screenshot once transferred.';
    return `\n\nPlease transfer the amount to:\n*UPI ID:* ${settings.upiId}${payeePart}${phonePart}\n\n_${noteText}_`;
}

function renderWhatsAppTemplate(template, fallbackTemplate, variables) {
    const activeTemplate = (template && template.trim().length > 0) ? template : fallbackTemplate;
    return activeTemplate.replace(/\{\{(\w+)\}\}/g, (match, key) => {
        if (Object.prototype.hasOwnProperty.call(variables, key)) {
            const val = variables[key];
            return val !== undefined && val !== null ? String(val) : '';
        }
        return match;
    });
}

describe('WhatsApp Message Template Rendering', () => {
    const sampleVars = {
        tenantName: 'John Doe',
        month: 'Aug 2026',
        liters: '1,200',
        rent: '₹8,500',
        garbage: '₹60',
        water: '₹300',
        total: '₹8,860',
        upiSection: buildUpiFooter({
            upiId: '9959088398-2@ybl',
            payeeName: 'M Nithiya Kala',
            upiPhone: '9959088398',
            paymentNote: 'Please transfer to updated UPI ID.'
        }),
        upiId: '9959088398-2@ybl',
        payeeName: 'M Nithiya Kala',
        upiPhone: '9959088398',
        paymentNote: 'Please transfer to updated UPI ID.'
    };

    test('renders default template identically when no custom template is set', () => {
        const result = renderWhatsAppTemplate(undefined, DEFAULT_WATER_BILL_TEMPLATE, sampleVars);
        expect(result).toContain('Hi John Doe,');
        expect(result).toContain('Water Bill - Aug 2026');
        expect(result).toContain('No of Ltrs - 1,200');
        expect(result).toContain('*Total Amount: ₹8,860*');
        expect(result).toContain('*UPI ID:* 9959088398-2@ybl (M Nithiya Kala)');
    });

    test('renders custom edited template with placeholders', () => {
        const custom = 'Hello {{tenantName}}! Your {{month}} total is {{total}}. Pay via UPI: {{upiId}}.';
        const result = renderWhatsAppTemplate(custom, DEFAULT_WATER_BILL_TEMPLATE, sampleVars);
        expect(result).toBe('Hello John Doe! Your Aug 2026 total is ₹8,860. Pay via UPI: 9959088398-2@ybl.');
    });

    test('falls back to default template when custom template is empty/whitespace', () => {
        const result = renderWhatsAppTemplate('   \n  ', DEFAULT_WATER_BILL_TEMPLATE, sampleVars);
        expect(result).toContain('Hi John Doe,');
        expect(result).toContain('Water Bill - Aug 2026');
    });
});
