// Class forms. Each form is served at /<slug> and stored in form_responses.
// Edit labels and fields here; the pages, validation and admin view follow.

export const FORMS = {
  'test-1': {
    slug: 'test-1',
    title: 'Test 1: Case study analysis',
    intro: 'Work on your own, without the tool. Enter your answers below and submit before the timer ends.',
    fields: [
      { name: 'answers', label: 'Your answers', type: 'textarea', rows: 12, required: true },
      { name: 'questions', label: 'The questions you would ask, one per line', type: 'textarea', rows: 8 },
    ],
  },
  'test-2': {
    slug: 'test-2',
    title: 'Test 2: Group interview',
    intro: 'The case study group interview with Sam. Enter your group\'s answers; we will discuss them in class.',
    fields: [
      { name: 'group', label: 'Your group', type: 'text', required: true, placeholder: 'Group name or number' },
      { name: 'questions', label: 'The questions you asked, one per line', type: 'textarea', rows: 8, required: true },
      { name: 'answers', label: 'Your answers and conclusions', type: 'textarea', rows: 10 },
    ],
  },
  'self-review': {
    slug: 'self-review',
    title: 'Self review',
    intro: 'Please fill this in after class.',
    fields: [
      { name: 'strategy', label: 'a) How would you describe your strategy pre and post practice?', type: 'textarea', rows: 7, required: true },
      { name: 'question_origin', label: 'b) How did you come up with the questions you have provided for the final assessment?', type: 'textarea', rows: 7, required: true },
      { name: 'mistakes_self', label: 'c) You were taught several cases of mistakes one can make in this process during class. Describe some mistakes i) you made', type: 'textarea', rows: 6, required: true },
      { name: 'mistakes_peers', label: 'ii) your peers made in group interview', type: 'textarea', rows: 6, required: true },
    ],
  },
  'focus-group': {
    slug: 'focus-group',
    title: 'Focus group sign-up',
    intro: 'Leave your email if you would like to join the focus group.',
    fields: [
      { name: 'email', label: 'Email', type: 'email', required: true },
      { name: 'note', label: 'Anything we should know (optional)', type: 'textarea', rows: 4 },
      { name: 'consent', label: 'I agree to be contacted about the focus group.', type: 'checkbox', required: true },
    ],
  },
};

export const FORM_ORDER = ['test-1', 'test-2', 'self-review', 'focus-group'];

const LIMITS = { text: 200, email: 200, textarea: 8000 };

// Returns { ok: true, payload } or { ok: false, error }.
export function validateForm(form, body) {
  const payload = {};
  for (const field of form.fields) {
    const raw = body?.[field.name];
    if (field.type === 'checkbox') {
      const checked = raw === true || raw === 'on' || raw === 'true';
      if (field.required && !checked) return { ok: false, error: `Please tick: ${field.label}` };
      payload[field.name] = checked;
      continue;
    }
    const value = typeof raw === 'string' ? raw.trim() : '';
    if (field.required && !value) return { ok: false, error: `Please fill in: ${field.label}` };
    const limit = LIMITS[field.type] || 2000;
    if (value.length > limit) return { ok: false, error: `${field.label} is too long (limit ${limit} characters).` };
    if (field.type === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      return { ok: false, error: 'Please enter a valid email address.' };
    }
    payload[field.name] = value;
  }
  return { ok: true, payload };
}
