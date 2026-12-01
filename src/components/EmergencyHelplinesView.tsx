import React from 'react';
import { AlertTriangle, Phone, PhoneCall, ShieldCheck } from 'lucide-react';

interface HelplineEntry {
  number: string;
  service: string;
  description: string;
  category: 'Core Emergency' | 'Medical & Disaster' | 'Citizen Support';
}

const INDIA_HELPLINES: HelplineEntry[] = [
  {
    number: '112',
    service: 'National Emergency',
    description: 'Single pan-India emergency response number connecting police, fire, and medical dispatch.',
    category: 'Core Emergency',
  },
  {
    number: '100',
    service: 'Police',
    description: 'Law enforcement, traffic emergencies, and immediate public safety assistance.',
    category: 'Core Emergency',
  },
  {
    number: '101',
    service: 'Fire',
    description: 'Fire brigade, rescue from trapped structures, and hazardous material response.',
    category: 'Core Emergency',
  },
  {
    number: '102',
    service: 'Ambulance',
    description: 'Standard medical transport and maternity ambulance services.',
    category: 'Medical & Disaster',
  },
  {
    number: '108',
    service: 'Emergency Ambulance',
    description: '24x7 emergency medical, trauma, and critical care ambulance response.',
    category: 'Medical & Disaster',
  },
  {
    number: '1078',
    service: 'Disaster Management',
    description: 'NDMA / disaster relief helpline for flood, cyclone, earthquake, and rescue coordination.',
    category: 'Medical & Disaster',
  },
  {
    number: '1091',
    service: 'Women Helpline',
    description: '24-hour emergency assistance and distress support for women.',
    category: 'Citizen Support',
  },
  {
    number: '1098',
    service: 'Childline',
    description: '24-hour emergency outreach and protection helpline for children in distress.',
    category: 'Citizen Support',
  },
];

export const EmergencyHelplinesView: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <h1 className="text-2xl font-bold tracking-tight text-[#0B1F3A]">
              Emergency Helplines (India Reference Directory)
            </h1>
            <p className="text-sm text-slate-700 leading-relaxed">
              Quick-dial reference directory for national emergency, rescue, medical, disaster management, and citizen support services.
            </p>
          </div>
          <a
            href="tel:112"
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#B91C1C] text-white hover:bg-[#991B1B] shadow-sm transition-colors whitespace-nowrap shrink-0"
          >
            <PhoneCall className="w-4 h-4" aria-hidden="true" />
            Call 112 Now
          </a>
        </div>

        {/* Required Honest Verification Note */}
        <div
          role="note"
          className="mt-5 px-4 py-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 text-sm flex items-start gap-2.5"
        >
          <AlertTriangle
            className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>
            <strong className="font-semibold text-[#92400E]">Static Reference Notice: </strong>
            Numbers are for reference. Verify on official government sites before relying on them. This app does not place calls or alerts.
          </span>
        </div>
      </div>

      {/* Tap-to-Call Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {INDIA_HELPLINES.map((item) => (
          <article
            key={item.number}
            className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 flex flex-col justify-between gap-4 hover:border-[#0F766E]/50 transition-colors"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-sm font-medium text-slate-700">
                <span>{item.category}</span>
                <ShieldCheck className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
              </div>

              <div>
                <div className="text-2xl font-bold text-[#0B1F3A] tabular-nums">
                  {item.number}
                </div>
                <h2 className="text-base font-semibold text-[#0B1F3A] mt-0.5">
                  {item.service}
                </h2>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">
                {item.description}
              </p>
            </div>

            <a
              href={`tel:${item.number}`}
              aria-label={`Tap to call ${item.service} at ${item.number}`}
              className="inline-flex items-center justify-center gap-2 w-full px-3.5 py-2.5 text-sm font-semibold rounded-lg bg-[#0F766E] text-white hover:bg-[#115E59] transition-colors"
            >
              <Phone className="w-4 h-4" aria-hidden="true" />
              Tap to Call {item.number}
            </a>
          </article>
        ))}
      </div>
    </div>
  );
};
