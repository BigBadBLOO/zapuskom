export const STAGES = [
  { id: 'new', name: 'Заявка' },
  { id: 'work', name: 'Обработка' },
  { id: 'client', name: 'Клиент' },
];

const sum = (list, pick) => list.reduce((total, item) => total + (Number(pick(item)) || 0), 0);
const ratio = (part, whole) => (whole ? part / whole : null);
export const stageIndex = (id) => STAGES.findIndex((stage) => stage.id === id);

export const moveLead = (lead, stage) => ({
  ...lead,
  stage,
  reached: stage === 'lost' ? lead.reached : stageIndex(stage),
});

export const leadMoney = (lead) => {
  const received = sum(lead.payments, ({ amount }) => amount);
  const project = sum(lead.payments.filter(({ kind }) => kind === 'project'), ({ amount }) => amount);
  return {
    received,
    due: lead.stage === 'client' ? Math.max(0, lead.price - project) : 0,
    perHour: ratio(project, lead.hours),
  };
};

export const funnel = (leads) =>
  STAGES.map(({ id, name }, index) => {
    const reached = leads.filter((lead) => lead.reached >= index).length;
    const previous = index ? leads.filter((lead) => lead.reached >= index - 1).length : 0;
    return { id, name, reached, conversion: index ? ratio(reached, previous) : null };
  });

export const totals = (leads, spend, month) => {
  const payments = leads.flatMap((lead) => lead.payments);
  const received = sum(payments, ({ amount }) => amount);
  const spent = sum(spend, ({ amount }) => amount);
  return {
    month: sum(payments.filter(({ date }) => date.startsWith(month)), ({ amount }) => amount),
    received,
    spent,
    due: sum(leads, (lead) => leadMoney(lead).due),
    monthly: sum(leads.filter(({ stage }) => stage === 'client'), ({ monthly }) => monthly),
  };
};

export const channels = (leads, spend) =>
  [...new Set([...leads, ...spend].map(({ source }) => source))]
    .map((source) => {
      const own = leads.filter((lead) => lead.source === source);
      const clients = own.filter(({ reached }) => reached >= stageIndex('client')).length;
      const spent = sum(spend.filter((item) => item.source === source), ({ amount }) => amount);
      return {
        source,
        leads: own.length,
        clients,
        conversion: ratio(clients, own.length),
        spent,
        perLead: ratio(spent, own.length),
        perClient: ratio(spent, clients),
        received: sum(own, (lead) => leadMoney(lead).received),
      };
    })
    .sort((a, b) => b.received - a.received || b.leads - a.leads);
