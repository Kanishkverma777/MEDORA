import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, ArrowUp, Search } from 'lucide-react'
import { SpecialtyArt, SpecialtySelect, DateField } from '../components/Common'
import { specialties, directoryPath, nowIST } from '../utils/clinic'
import clinic from '../assets/clinic.jpg'

export default function Home(){
  const [specialty,setSpecialty]=useState('')
  const [date,setDate]=useState('')
  const [expanded,setExpanded]=useState(false)
  const navigate=useNavigate()
  return <div className="wrap home">
    <section className="hero" data-enter="" aria-labelledby="hero-heading">
      <img className="hero-photo" src={clinic} alt="" fetchPriority="high"/>
      <div className="hero-content">
        <h1 id="hero-heading">Find the right doctor,<br/><em>right on time.</em></h1>
        <p>Choose a specialty, check available times and book a 30‑minute appointment.</p>
        <form className="searchbar" onSubmit={e=>{e.preventDefault();navigate(directoryPath(specialty,date))}}>
          <SpecialtySelect value={specialty} onChange={setSpecialty}/>
          <DateField date={date} min={nowIST().date} onChange={setDate}/>
          <button className="btn"><Search size={19}/>Search</button>
        </form>
      </div>
    </section>
    <section className="specialties" aria-labelledby="specialty-heading">
      <div className="row between"><h2 id="specialty-heading">Browse by specialty</h2>
        <button className="link" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
          {expanded?<>Show less<ArrowUp size={18}/></>:<>View all<ArrowRight size={18}/></>}
        </button>
      </div>
      <div className="specialty-grid">
        {specialties.slice(0,expanded?10:6).map(name=><Link key={name} to={directoryPath(name,date)} className="specialty">
          <SpecialtyArt name={name}/>{name}
        </Link>)}
      </div>
    </section>
  </div>
}
