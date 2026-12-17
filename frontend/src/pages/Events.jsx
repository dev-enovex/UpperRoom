import SEO from '../components/SEO';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, MapPin, ArrowUpRight } from 'lucide-react';
import api from '../services/api';
import styles from './Events.module.css';
const samples=[{_id:'soar-summit',title:'UpperRoom SOAR Summit',subtitle:'Arise. Grow. Soar.',description:'A gathering for encounter, equipping and purposeful living.',date:'Date to be announced',venue:'Nigeria',status:'published',banner:''}];
export default function Events(){const [events,setEvents]=useState(samples);const [busy,setBusy]=useState(true);useEffect(()=>{api.get('/events').then(r=>setEvents(r.data.events)).catch(()=>{}).finally(()=>setBusy(false));},[]);return (
  <>
    <SEO
      title="Upcoming Events | Upper Room SOAR Company"
      description="Explore upcoming events by Upper Room SOAR Company, including SOAR Summit gatherings, Christian fellowship, spiritual encounters, leadership development and purposeful growth."
    />
    <section className={styles.page}><header className={styles.hero}><span className={styles.kicker}>GATHER WITH PURPOSE</span><h1>Upcoming <em>events</em></h1><p className={styles.lead}>Find your next opportunity to encounter, connect and grow.</p></header>{busy&&<p className={styles.muted}>Checking for the latest events…</p>}<div className={styles.grid}>{events.map((e,i)=><article className={styles.card} key={e._id}>
<div className={styles.art}>
  {e.banner ? (
    <img
      src={e.banner}
      alt={`${e.title} flyer`}
    />
  ) : (
    <>
      <span>SOAR</span>
      <small>UPPERROOM · {String(i + 1).padStart(2, '0')}</small>
    </>
  )}
</div>
<div className={styles.body}><span className={styles.status}>{e.status==='published'?'REGISTRATION / INFORMATION':'COMING SOON'}</span><h2>{e.title}</h2><p>{e.description||e.subtitle}</p><div className={styles.meta}><span><CalendarDays size={15}/>{e.dateLabel||e.date||'Date to be announced'}</span><span><MapPin size={15}/>{e.venue||'Nigeria'}</span></div><Link to={`/events/${e._id}`} className={styles.link}>Explore event <ArrowUpRight size={16}/></Link></div></article>)}</div>

<div className={styles.testimonyInvite}>
  <span className={styles.kicker}>YOUR STORY MATTERS</span>
  <h2>Did a SOAR gathering make an impact on your life?</h2>
  <p>
    Share your experience from a summit, event or fellowship gathering.
    Your testimony could inspire and encourage someone else.
  </p>
  <Link to="/testimonies#share-testimony" className={styles.testimonyLink}>
    Share your event testimony <ArrowUpRight size={16} />
  </Link>
</div>

</section>
  </>
  );
}
