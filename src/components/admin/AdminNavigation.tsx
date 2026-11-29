'use client';
import { usePathname } from 'next/navigation';
import StudioNavigation from '@/components/StudioNavigation';
import { ActionLink } from '@/components/ActionFeedback';
const sections: [string, [string,string][]][] = [
 ['', [['Sales overview','/admin/overview'],['Studios','/admin'],['Prospects','/admin/prospects'],['Pricing','/admin/pricing'],['Support activity','/admin/support']]],
 ['Social Calendar', [['Social calendar','/admin/social'],['Ideas','/admin/social/ideas'],['What’s on','/admin/social/whats-on'],['Launches & milestones','/admin/calendar'],['Guidelines','/admin/social/guidelines'],['Content','/admin/social/content'],['Analytics','/admin/social/analytics']]],
 ['Marketing', [['Campaigns','/admin/marketing/campaigns'],['Marketing contacts','/admin/contacts'],['Search & Visibility','/admin/marketing/search-console'],['Google Business','/admin/marketing/google-business'],['Google Ads','/admin/marketing/google-ads'],['Website Analytics','/admin/marketing/website-analytics'],['Reviews','/admin/marketing/reviews']]],
 ['Brand assets', [['Media library','/admin/media']]],
];
export default function AdminNavigation(){
 const pathname=usePathname();
 return <div className="admin-navigation"><StudioNavigation label="Admin navigation" groups={sections.map(([heading,links])=>({heading,selected:heading==='Social Calendar'?(pathname.startsWith('/admin/social')||pathname==='/admin/calendar'):heading==='Marketing'?pathname.startsWith('/admin/marketing')||['/admin/campaigns','/admin/contacts'].includes(pathname):false,content:links.map(([label,path])=>{
 const selected=pathname===path||(path==='/admin/marketing/campaigns'&&pathname==='/admin/campaigns');
 return <ActionLink key={path} href={path} className={'studio-nav'+(selected?' is-active':'')} aria-current={selected?'page':undefined}>{label}</ActionLink>;
 })}))}/></div>;
}
