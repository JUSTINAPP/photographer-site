'use client';

import { useEffect, useId, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { ChevronDown } from 'lucide-react';

type Group = { heading: string; selected: boolean; content: ReactNode };

export default function StudioNavigation({ groups, label = "Studio navigation" }: { groups: Group[]; label?:string }) {
  const pathname = usePathname();
  const activeGroup = groups.find(group => group.selected)?.heading ?? null;
  const [open, setOpen] = useState<string | null>(activeGroup);
  const id = useId();
  useEffect(() => { setOpen(activeGroup); }, [pathname, activeGroup]);

  return <nav aria-label={label}>{groups.map(({ heading, selected, content }, index) => {
    const collapsible = heading === 'Social Calendar' || heading === 'Marketing';
    const expanded = open === heading;
    const panelId = `${id}-section-${index}`;
    return <div key={heading} className={'studio-nav-group' + (collapsible ? ' growth-nav-group' : '')}>
      {collapsible ? <button type="button" className={'studio-nav-toggle' + (selected ? ' has-active-page' : '')}
        aria-expanded={expanded} aria-controls={panelId} onClick={() => setOpen(expanded ? null : heading)}>
        {heading}<ChevronDown size={16} aria-hidden="true" />
      </button> : heading && <p className="nav-heading">{heading}</p>}
      {collapsible ? <div id={panelId} hidden={!expanded}>{content}</div> : content}
    </div>;
  })}</nav>;
}
