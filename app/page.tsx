'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible'
import {
  FiClock, FiUser, FiUsers, FiSearch, FiChevronLeft, FiChevronRight,
  FiLock, FiMic, FiCheck, FiAlertTriangle, FiWifi, FiWifiOff,
  FiMenu, FiX, FiFileText, FiMapPin, FiCalendar, FiEdit3, FiSave, FiRefreshCw
} from 'react-icons/fi'
import { Loader2 } from 'lucide-react'

// ─── TYPES ─────────────────────────────────────────────────────────────────────

interface Facility {
  id: string
  name: string
  address: string
  patientCount: number
  phone: string
}

interface Patient {
  id: string
  facilityId: string
  firstName: string
  lastName: string
  dob: string
  roomNumber: string
  visitStatus: 'pending' | 'in-progress' | 'finalized' | 'refused'
  allergies: string[]
  medications: string[]
  restrictions: string[]
  priorVisits: PriorVisit[]
}

interface PriorVisit {
  date: string
  noteHeader: string
  subjective: string
  objective: string
  assessment: string
  plan: string
  provider: string
}

interface SOAPNote {
  noteHeader: string
  subjective: string
  objective: string
  assessment: string
  plan: string
  flags: string
}

type ViewType = 'facilities' | 'roster' | 'patient'
type SyncStatus = 'synced' | 'syncing' | 'offline'

// ─── CONSTANTS ─────────────────────────────────────────────────────────────────

const VISIT_NOTE_AGENT_ID = '699c467723f6c95dc50e8cbc'
const PROVIDER_NAME = 'Dr. Elena Vasquez, DDS'

// ─── MOCK DATA ─────────────────────────────────────────────────────────────────

const MOCK_FACILITIES: Facility[] = [
  { id: 'f1', name: 'Sunrise Senior Living', address: '1240 Pacific Ave, Long Beach, CA 90802', patientCount: 12, phone: '(562) 555-0134' },
  { id: 'f2', name: 'Golden Oaks Care Center', address: '890 Harbor Blvd, Anaheim, CA 92805', patientCount: 9, phone: '(714) 555-0267' },
  { id: 'f3', name: 'Magnolia Gardens', address: '3456 Wilshire Blvd, Los Angeles, CA 90010', patientCount: 11, phone: '(213) 555-0398' },
  { id: 'f4', name: 'Heritage Hills Nursing', address: '5678 Sunset Dr, Pasadena, CA 91101', patientCount: 8, phone: '(626) 555-0421' },
]

const MOCK_PATIENTS: Patient[] = [
  { id: 'p1', facilityId: 'f1', firstName: 'Margaret', lastName: 'Chen', dob: '1938-03-14', roomNumber: '102A', visitStatus: 'pending', allergies: ['Penicillin', 'Latex'], medications: ['Lisinopril 10mg', 'Metformin 500mg', 'Aspirin 81mg'], restrictions: ['NPO after midnight for procedures'], priorVisits: [{ date: '2025-11-15', noteHeader: 'Routine Dental Exam - Margaret Chen', subjective: 'Patient reports mild discomfort in lower left quadrant when chewing. Denies swelling or bleeding gums. Last dental visit 6 months ago.', objective: 'Extraoral exam WNL. Intraoral: Mild gingivitis noted in mandibular anterior region. Tooth #19 has Class II amalgam with marginal breakdown. No caries detected on visual exam. Oral hygiene fair.', assessment: 'Gingivitis, localized. Defective restoration #19. Overall oral health stable.', plan: 'OHI reinforced. Recommended replacement of #19 restoration at next visit. Continue current home care routine. Follow-up in 6 months.', provider: 'Dr. Elena Vasquez, DDS' }] },
  { id: 'p2', facilityId: 'f1', firstName: 'Robert', lastName: 'Williams', dob: '1942-07-22', roomNumber: '105B', visitStatus: 'pending', allergies: ['Sulfa drugs'], medications: ['Warfarin 5mg', 'Atorvastatin 20mg', 'Amlodipine 5mg'], restrictions: ['INR must be checked before extractions', 'Bleeding precautions'], priorVisits: [{ date: '2025-10-20', noteHeader: 'Routine Dental Exam - Robert Williams', subjective: 'Patient presents for routine exam. Reports upper denture feels loose. No pain reported. Denies difficulty swallowing.', objective: 'Upper complete denture ill-fitting with poor retention. Lower partial denture stable. Remaining teeth #22, #27 with moderate attrition. No caries. Mild xerostomia noted.', assessment: 'Ill-fitting maxillary denture. Xerostomia likely medication-related. Moderate tooth attrition.', plan: 'Reline upper denture. Prescribed Biotene mouthwash for dry mouth. OHI reviewed. Return in 3 months for denture adjustment.', provider: 'Dr. Elena Vasquez, DDS' }] },
  { id: 'p3', facilityId: 'f1', firstName: 'Dorothy', lastName: 'Martinez', dob: '1935-11-08', roomNumber: '108', visitStatus: 'in-progress', allergies: [], medications: ['Donepezil 10mg', 'Omeprazole 20mg'], restrictions: ['Dementia - may need additional time and reassurance', 'Caregiver present during treatment'], priorVisits: [] },
  { id: 'p4', facilityId: 'f1', firstName: 'James', lastName: 'Thompson', dob: '1940-05-30', roomNumber: '112A', visitStatus: 'finalized', allergies: ['Codeine'], medications: ['Metoprolol 50mg', 'Losartan 50mg', 'Insulin glargine'], restrictions: ['Diabetic - monitor blood glucose before treatment'], priorVisits: [{ date: '2026-01-10', noteHeader: 'Emergency Visit - James Thompson', subjective: 'Patient reports acute pain in upper right area, onset 2 days ago. Pain is throbbing, rated 7/10. Difficulty eating on right side. Reports facial swelling noticed this morning.', objective: 'Right buccal swelling noted extraorally. Intraoral: Tooth #3 with large MOD amalgam, percussion positive, palpation positive buccal. Mobility Grade I. Periapical radiolucency noted on PA radiograph. Temperature test negative.', assessment: 'Periapical abscess #3. Necrotic pulp.', plan: 'I&D performed, prescribed Amoxicillin 500mg TID x 7 days (no penicillin allergy). Ibuprofen 600mg Q6H PRN pain. Referred for endodontic evaluation. Follow-up in 48 hours to assess drainage.', provider: 'Dr. Elena Vasquez, DDS' }] },
  { id: 'p5', facilityId: 'f1', firstName: 'Evelyn', lastName: 'Park', dob: '1944-09-17', roomNumber: '115', visitStatus: 'pending', allergies: ['Ibuprofen'], medications: ['Levothyroxine 75mcg', 'Calcium 600mg + D3'], restrictions: [], priorVisits: [] },
  { id: 'p6', facilityId: 'f1', firstName: 'Harold', lastName: 'Nguyen', dob: '1937-01-25', roomNumber: '118B', visitStatus: 'refused', allergies: [], medications: ['Tamsulosin 0.4mg', 'Gabapentin 300mg'], restrictions: ['Patient is a fall risk'], priorVisits: [] },
  { id: 'p7', facilityId: 'f1', firstName: 'Virginia', lastName: 'Jackson', dob: '1941-12-03', roomNumber: '120', visitStatus: 'pending', allergies: ['Erythromycin'], medications: ['Furosemide 40mg', 'Potassium chloride 20mEq'], restrictions: ['Wheelchair-bound', 'Transfer assistance needed'], priorVisits: [] },
  { id: 'p8', facilityId: 'f1', firstName: 'Frank', lastName: 'Davis', dob: '1939-06-11', roomNumber: '122A', visitStatus: 'pending', allergies: [], medications: ['Clopidogrel 75mg', 'Pantoprazole 40mg'], restrictions: ['Bleeding precautions - on antiplatelet therapy'], priorVisits: [] },
  { id: 'p9', facilityId: 'f2', firstName: 'Betty', lastName: 'Anderson', dob: '1936-04-19', roomNumber: '201', visitStatus: 'pending', allergies: ['Aspirin', 'NSAIDs'], medications: ['Alendronate 70mg weekly', 'Vitamin D 2000IU'], restrictions: ['Bisphosphonate use - caution with extractions'], priorVisits: [] },
  { id: 'p10', facilityId: 'f2', firstName: 'George', lastName: 'Wilson', dob: '1943-08-07', roomNumber: '205B', visitStatus: 'pending', allergies: [], medications: ['Sertraline 50mg', 'Lorazepam 0.5mg PRN'], restrictions: [], priorVisits: [] },
  { id: 'p11', facilityId: 'f2', firstName: 'Ruth', lastName: 'Taylor', dob: '1934-02-28', roomNumber: '210', visitStatus: 'pending', allergies: ['Fluoride'], medications: ['Rivastigmine patch 9.5mg', 'Memantine 10mg'], restrictions: ['Advanced dementia - limited cooperation expected'], priorVisits: [] },
  { id: 'p12', facilityId: 'f3', firstName: 'Walter', lastName: 'Brown', dob: '1938-10-14', roomNumber: '301A', visitStatus: 'pending', allergies: [], medications: ['Prednisone 5mg', 'Omeprazole 40mg', 'Methotrexate 15mg weekly'], restrictions: ['Immunosuppressed - infection precautions'], priorVisits: [] },
  { id: 'p13', facilityId: 'f3', firstName: 'Helen', lastName: 'Garcia', dob: '1940-07-03', roomNumber: '305', visitStatus: 'pending', allergies: ['Amoxicillin'], medications: ['Amlodipine 10mg', 'HCTZ 25mg'], restrictions: [], priorVisits: [] },
  { id: 'p14', facilityId: 'f4', firstName: 'Arthur', lastName: 'Lee', dob: '1941-11-20', roomNumber: '401', visitStatus: 'pending', allergies: [], medications: ['Carvedilol 25mg', 'Digoxin 0.125mg'], restrictions: ['CHF - semi-upright positioning preferred'], priorVisits: [] },
]

const SAMPLE_OBSERVATIONS = `Patient presents for routine dental examination. Reports no current complaints. States brushing twice daily with electric toothbrush. Flossing intermittently, approximately 2-3 times per week. Last professional cleaning was at previous visit 6 months ago.

Extraoral exam: No lymphadenopathy, TMJ WNL, no facial asymmetry. Intraoral exam: Oral mucosa pink and healthy, no lesions noted. Mild calculus buildup in mandibular anterior lingual surfaces. Gingival inflammation noted around teeth #18 and #19 with 4mm probing depths. All other probing depths 2-3mm. No bleeding on probing except #18 and #19 areas. Existing restorations intact. No new caries detected on visual and tactile exam.`

// ─── SAMPLE SOAP NOTE ──────────────────────────────────────────────────────────

const SAMPLE_SOAP: SOAPNote = {
  noteHeader: 'Routine Dental Exam - Margaret Chen | Sunrise Senior Living | 02/23/2026',
  subjective: 'Patient presents for routine dental examination. Reports no current complaints or pain. States she has been brushing twice daily with an electric toothbrush. Reports intermittent flossing, approximately 2-3 times per week. Last professional cleaning was approximately 6 months ago at previous visit. Patient denies difficulty chewing, swallowing, or any changes in oral tissues.',
  objective: 'Extraoral examination: No cervical lymphadenopathy. TMJ bilateral WNL with no clicking, popping, or deviation on opening. No facial asymmetry noted. Maximum opening adequate.\n\nIntraoral examination: Oral mucosa pink, moist, and healthy throughout. No lesions, ulcerations, or abnormalities noted on soft tissue exam. Tongue WNL. Floor of mouth WNL.\n\nPeriodontal findings: Mild supragingival and subgingival calculus buildup noted on mandibular anterior lingual surfaces. Gingival inflammation (erythema, mild edema) noted around teeth #18 and #19 with probing depths of 4mm on mesial and distal aspects. All other probing depths within normal limits at 2-3mm. Bleeding on probing limited to #18 and #19 buccal and lingual sites.\n\nRestorative findings: All existing restorations intact and functional. No new carious lesions detected on visual, tactile, or radiographic examination.',
  assessment: 'Localized mild gingivitis, mandibular anterior region and #18-19 area. Localized calculus buildup. Overall oral health stable with no acute pathology. Existing restorations satisfactory.',
  plan: '1. Prophylaxis performed with ultrasonic and hand scaling. Focused debridement in #18-19 area and mandibular anterior lingual surfaces.\n2. Oral hygiene instruction reinforced: Emphasized daily flossing, especially in posterior regions. Demonstrated Bass brushing technique for gingival margin.\n3. Fluoride varnish applied (5% NaF) to all teeth.\n4. Recommend follow-up in 6 months for routine exam and prophylaxis.\n5. Monitor #18-19 probing depths at next visit. If no improvement, consider localized SRP.',
  flags: '',
}

// ─── MARKDOWN RENDERER ─────────────────────────────────────────────────────────

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

// ─── ERROR BOUNDARY ────────────────────────────────────────────────────────────

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ─── SIDEBAR ───────────────────────────────────────────────────────────────────

function AppSidebar({
  expanded,
  onToggle,
  currentView,
  onNavigate,
}: {
  expanded: boolean
  onToggle: () => void
  currentView: ViewType
  onNavigate: (view: ViewType) => void
}) {
  const navItems = [
    { id: 'facilities' as ViewType, icon: FiMapPin, label: 'Facilities' },
    { id: 'roster' as ViewType, icon: FiUsers, label: 'Patients' },
    { id: 'patient' as ViewType, icon: FiFileText, label: 'Notes' },
  ]

  return (
    <div
      className="h-screen flex flex-col border-r border-border transition-all duration-300 flex-shrink-0"
      style={{
        width: expanded ? 200 : 64,
        backgroundColor: 'hsl(20, 28%, 6%)',
      }}
    >
      <div className="flex items-center justify-center h-14 border-b border-border">
        <button
          onClick={onToggle}
          className="min-w-[48px] min-h-[48px] flex items-center justify-center rounded-lg hover:bg-secondary transition-colors"
        >
          {expanded ? <FiX className="w-5 h-5" /> : <FiMenu className="w-5 h-5" />}
        </button>
      </div>
      <nav className="flex-1 py-4 space-y-1 px-2">
        {navItems.map((item) => {
          const isActive = currentView === item.id
          const Icon = item.icon
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full min-h-[48px] flex items-center gap-3 rounded-lg px-3 transition-all duration-200 ${isActive ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'}`}
            >
              <Icon className="w-5 h-5 flex-shrink-0" />
              {expanded && <span className="text-sm font-medium truncate">{item.label}</span>}
            </button>
          )
        })}
      </nav>
      <div className="p-2 border-t border-border">
        <div className="flex items-center justify-center min-h-[48px]">
          <FiUser className="w-5 h-5 text-muted-foreground" />
          {expanded && <span className="ml-3 text-xs text-muted-foreground truncate">Provider</span>}
        </div>
      </div>
    </div>
  )
}

// ─── HEADER ────────────────────────────────────────────────────────────────────

function AppHeader({
  facilityName,
  clockedIn,
  clockInTime,
  syncStatus,
  sampleMode,
  onSampleToggle,
}: {
  facilityName: string | null
  clockedIn: boolean
  clockInTime: string | null
  syncStatus: SyncStatus
  sampleMode: boolean
  onSampleToggle: (val: boolean) => void
}) {
  const syncDot = syncStatus === 'synced' ? 'bg-green-500' : syncStatus === 'syncing' ? 'bg-amber-500' : 'bg-red-500'
  const syncLabel = syncStatus === 'synced' ? 'Synced' : syncStatus === 'syncing' ? 'Syncing...' : 'Offline'

  return (
    <header className="h-14 bg-card border-b border-border flex items-center justify-between px-4 flex-shrink-0 sticky top-0 z-10">
      <div className="flex items-center gap-4">
        <h1 className="text-lg font-bold font-serif text-foreground tracking-wide">GADC</h1>
        <Separator orientation="vertical" className="h-6" />
        <span className="text-sm font-serif font-semibold text-foreground">{PROVIDER_NAME}</span>
        {facilityName && (
          <>
            <Separator orientation="vertical" className="h-6" />
            <span className="text-xs text-muted-foreground flex items-center gap-1.5">
              <FiMapPin className="w-3.5 h-3.5" />
              {facilityName}
            </span>
          </>
        )}
        {clockedIn && clockInTime && (
          <>
            <Separator orientation="vertical" className="h-6" />
            <span className="text-xs text-green-400 flex items-center gap-1.5">
              <FiClock className="w-3.5 h-3.5" />
              Clocked in {clockInTime}
            </span>
          </>
        )}
      </div>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${syncDot}`} />
          <span className="text-xs text-muted-foreground">{syncLabel}</span>
        </div>
        <Separator orientation="vertical" className="h-6" />
        <div className="flex items-center gap-2">
          <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">Sample Data</Label>
          <Switch id="sample-toggle" checked={sampleMode} onCheckedChange={onSampleToggle} />
        </div>
      </div>
    </header>
  )
}

// ─── FACILITY SELECTION SCREEN ─────────────────────────────────────────────────

function FacilityScreen({
  facilities,
  clockedInFacilityId,
  onClockIn,
  onClockOut,
}: {
  facilities: Facility[]
  clockedInFacilityId: string | null
  onClockIn: (id: string) => void
  onClockOut: () => void
}) {
  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="mb-6">
        <h2 className="text-2xl font-serif font-bold text-foreground mb-1">Facility Selection</h2>
        <p className="text-sm text-muted-foreground">Select a facility and clock in to begin your rounds.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {facilities.map((facility) => {
          const isClockedIn = clockedInFacilityId === facility.id
          return (
            <Card key={facility.id} className={`transition-all duration-200 hover:shadow-lg ${isClockedIn ? 'ring-1 ring-green-500/50' : ''}`}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-lg font-serif">{facility.name}</CardTitle>
                    <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                      <FiMapPin className="w-3 h-3" />
                      {facility.address}
                    </p>
                  </div>
                  {isClockedIn && (
                    <Badge className="bg-green-600/20 text-green-400 border-green-600/30">
                      <FiCheck className="w-3 h-3 mr-1" /> Clocked In
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <FiUsers className="w-4 h-4" />
                      {facility.patientCount} patients
                    </span>
                    <span className="flex items-center gap-1">
                      <FiCalendar className="w-4 h-4" />
                      {facility.phone}
                    </span>
                  </div>
                  {isClockedIn ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={onClockOut}
                      className="min-h-[48px] min-w-[120px] text-sm"
                    >
                      <FiClock className="w-4 h-4 mr-2" />
                      Clock Out
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => onClockIn(facility.id)}
                      className="min-h-[48px] min-w-[120px] text-sm bg-accent text-accent-foreground hover:bg-accent/80"
                      disabled={!!clockedInFacilityId && clockedInFacilityId !== facility.id}
                    >
                      <FiClock className="w-4 h-4 mr-2" />
                      Clock In
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}

// ─── PATIENT ROSTER SCREEN ─────────────────────────────────────────────────────

function RosterScreen({
  patients,
  facilityName,
  clockInTime,
  onSelectPatient,
  onBack,
}: {
  patients: Patient[]
  facilityName: string
  clockInTime: string | null
  onSelectPatient: (patient: Patient) => void
  onBack: () => void
}) {
  const [search, setSearch] = useState('')
  const filtered = patients.filter((p) => {
    const q = search.toLowerCase()
    const fullName = `${p.firstName} ${p.lastName}`.toLowerCase()
    return fullName.includes(q) || p.roomNumber.toLowerCase().includes(q)
  })

  const statusColor = (s: Patient['visitStatus']) => {
    switch (s) {
      case 'pending': return 'bg-amber-600/20 text-amber-400 border-amber-600/30'
      case 'in-progress': return 'bg-blue-600/20 text-blue-400 border-blue-600/30'
      case 'finalized': return 'bg-green-600/20 text-green-400 border-green-600/30'
      case 'refused': return 'bg-red-600/20 text-red-400 border-red-600/30'
      default: return 'bg-secondary text-secondary-foreground'
    }
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <button onClick={onBack} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-3 min-h-[48px]">
          <FiChevronLeft className="w-4 h-4" />
          Back to Facilities
        </button>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-serif font-bold text-foreground">{facilityName}</h2>
            <p className="text-sm text-muted-foreground mt-1 flex items-center gap-2">
              <span className="font-serif">{PROVIDER_NAME}</span>
              {clockInTime && (
                <>
                  <Separator orientation="vertical" className="h-4" />
                  <span className="text-green-400 flex items-center gap-1"><FiClock className="w-3 h-3" /> {clockInTime}</span>
                </>
              )}
            </p>
          </div>
          <Badge variant="outline" className="text-sm">{filtered.length} patients</Badge>
        </div>
      </div>

      <div className="relative mb-4">
        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search by name or room number..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10 min-h-[48px] bg-input border-border"
        />
        {search && (
          <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground min-w-[32px] min-h-[32px] flex items-center justify-center">
            <FiX className="w-4 h-4" />
          </button>
        )}
      </div>

      <ScrollArea className="h-[calc(100vh-260px)]">
        <div className="space-y-2">
          {filtered.map((patient) => (
            <button
              key={patient.id}
              onClick={() => onSelectPatient(patient)}
              className="w-full text-left bg-card border border-border rounded-lg p-4 hover:bg-secondary/50 transition-all duration-200 min-h-[72px] flex items-center justify-between group"
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center flex-shrink-0">
                  <FiUser className="w-5 h-5 text-muted-foreground" />
                </div>
                <div>
                  <p className="font-serif font-bold text-foreground" style={{ fontSize: '20px' }}>
                    {patient.lastName}, {patient.firstName}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    DOB: {patient.dob} | Room: <span className="text-blue-400 font-medium">{patient.roomNumber}</span>
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Badge className={statusColor(patient.visitStatus)}>
                  {patient.visitStatus === 'in-progress' ? 'In Progress' : patient.visitStatus.charAt(0).toUpperCase() + patient.visitStatus.slice(1)}
                </Badge>
                <FiChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors" />
              </div>
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <FiSearch className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No patients found matching your search.</p>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}

// ─── PATIENT VISIT SCREEN ──────────────────────────────────────────────────────

function PatientVisitScreen({
  patient,
  facilityName,
  onBack,
  sampleMode,
}: {
  patient: Patient
  facilityName: string
  onBack: () => void
  sampleMode: boolean
}) {
  const [observations, setObservations] = useState('')
  const [soapNote, setSoapNote] = useState<SOAPNote | null>(null)
  const [generating, setGenerating] = useState(false)
  const [agentError, setAgentError] = useState<string | null>(null)
  const [finalized, setFinalized] = useState(patient.visitStatus === 'finalized')
  const [showPinDialog, setShowPinDialog] = useState(false)
  const [pinDigits, setPinDigits] = useState(['', '', '', ''])
  const [pinError, setPinError] = useState('')
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  const pinRefs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)]
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Initialize sample data when sample mode is on
  useEffect(() => {
    if (sampleMode && !soapNote) {
      setObservations(SAMPLE_OBSERVATIONS)
      setSoapNote(SAMPLE_SOAP)
    }
    if (!sampleMode && observations === SAMPLE_OBSERVATIONS) {
      setObservations('')
      setSoapNote(null)
    }
  }, [sampleMode]) // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-save simulation
  const triggerAutoSave = useCallback(() => {
    if (finalized) return
    setSaveStatus('saving')
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(() => {
      setSaveStatus('saved')
      saveTimerRef.current = setTimeout(() => {
        setSaveStatus('idle')
      }, 3000)
    }, 500)
  }, [finalized])

  const handleNoteChange = useCallback((field: keyof SOAPNote, value: string) => {
    if (finalized) return
    setSoapNote((prev) => prev ? { ...prev, [field]: value } : null)
    triggerAutoSave()
  }, [finalized, triggerAutoSave])

  const handleGenerateNote = async () => {
    if (!observations.trim()) return
    setGenerating(true)
    setAgentError(null)
    setActiveAgentId(VISIT_NOTE_AGENT_ID)

    const now = new Date()
    const ptOptions: Intl.DateTimeFormatOptions = { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }
    const ptDate = now.toLocaleString('en-US', ptOptions)

    const message = `Patient: ${patient.firstName} ${patient.lastName}
Facility: ${facilityName}
Visit Type: Routine Dental Visit
Date: ${ptDate} (Pacific Time)
DOB: ${patient.dob}
Room: ${patient.roomNumber}
Allergies: ${patient.allergies.length > 0 ? patient.allergies.join(', ') : 'NKDA'}
Medications: ${patient.medications.length > 0 ? patient.medications.join(', ') : 'None reported'}
Restrictions: ${patient.restrictions.length > 0 ? patient.restrictions.join(', ') : 'None'}

Clinical Observations:
${observations}`

    try {
      const result = await callAIAgent(message, VISIT_NOTE_AGENT_ID)
      if (result.success) {
        let parsed = result?.response?.result
        if (typeof parsed === 'string') {
          try { parsed = JSON.parse(parsed) } catch { /* keep as-is */ }
        }
        if (parsed && typeof parsed === 'object') {
          setSoapNote({
            noteHeader: parsed?.note_header ?? '',
            subjective: parsed?.subjective ?? '',
            objective: parsed?.objective ?? '',
            assessment: parsed?.assessment ?? '',
            plan: parsed?.plan ?? '',
            flags: parsed?.flags ?? '',
          })
        } else {
          setAgentError('Unexpected response format from the agent.')
        }
      } else {
        setAgentError(result?.error ?? 'Failed to generate visit note. Please try again.')
      }
    } catch (err) {
      setAgentError('Network error. Please check your connection and try again.')
    } finally {
      setGenerating(false)
      setActiveAgentId(null)
    }
  }

  const handlePinInput = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return
    const newDigits = [...pinDigits]
    newDigits[index] = value.slice(-1)
    setPinDigits(newDigits)
    setPinError('')
    if (value && index < 3) {
      pinRefs[index + 1]?.current?.focus()
    }
  }

  const handlePinKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !pinDigits[index] && index > 0) {
      pinRefs[index - 1]?.current?.focus()
    }
  }

  const handleFinalize = () => {
    const pin = pinDigits.join('')
    if (pin.length < 4) {
      setPinError('Please enter all 4 digits.')
      return
    }
    // Accept any 4-digit PIN for demo
    setFinalized(true)
    setShowPinDialog(false)
    setPinDigits(['', '', '', ''])
  }

  const openPinDialog = () => {
    setPinDigits(['', '', '', ''])
    setPinError('')
    setShowPinDialog(true)
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      {/* Back + Patient Header */}
      <button onClick={onBack} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-3 min-h-[48px]">
        <FiChevronLeft className="w-4 h-4" />
        Back to Patient Roster
      </button>

      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="font-serif font-bold text-foreground" style={{ fontSize: '26px' }}>
            {patient.lastName}, {patient.firstName}
          </h2>
          <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground flex-wrap">
            <span>DOB: {patient.dob}</span>
            <Separator orientation="vertical" className="h-4" />
            <span>Room: <span className="text-blue-400 font-medium">{patient.roomNumber}</span></span>
            <Separator orientation="vertical" className="h-4" />
            <span>{facilityName}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {finalized && (
            <Badge className="bg-green-600/20 text-green-400 border-green-600/30">
              <FiLock className="w-3 h-3 mr-1" /> Finalized
            </Badge>
          )}
          {saveStatus === 'saving' && (
            <span className="text-xs text-amber-400 flex items-center gap-1">
              <Loader2 className="w-3 h-3 animate-spin" /> Saving...
            </span>
          )}
          {saveStatus === 'saved' && (
            <span className="text-xs text-green-400 flex items-center gap-1">
              <FiCheck className="w-3 h-3" /> Saved
            </span>
          )}
        </div>
      </div>

      <ScrollArea className="h-[calc(100vh-180px)]">
        <div className="space-y-6 pb-8">
          {/* Demographics */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-serif flex items-center gap-2">
                <FiUser className="w-4 h-4 text-accent" />
                Demographics
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground text-xs">Full Name</span>
                  <p className="font-medium">{patient.firstName} {patient.lastName}</p>
                </div>
                <div>
                  <span className="text-muted-foreground text-xs">Date of Birth</span>
                  <p className="font-medium">{patient.dob}</p>
                </div>
                <div>
                  <span className="text-muted-foreground text-xs">Facility</span>
                  <p className="font-medium">{facilityName}</p>
                </div>
                <div>
                  <span className="text-muted-foreground text-xs">Room</span>
                  <p className="font-medium text-blue-400">{patient.roomNumber}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Medical History */}
          <Collapsible open={historyOpen} onOpenChange={setHistoryOpen}>
            <Card>
              <CollapsibleTrigger asChild>
                <CardHeader className="cursor-pointer hover:bg-secondary/30 transition-colors pb-2">
                  <CardTitle className="text-base font-serif flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <FiAlertTriangle className="w-4 h-4 text-accent" />
                      Medical History
                    </span>
                    <FiChevronRight className={`w-4 h-4 transition-transform duration-200 ${historyOpen ? 'rotate-90' : ''}`} />
                  </CardTitle>
                </CardHeader>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <CardContent className="space-y-4">
                  <div>
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Allergies</h4>
                    <div className="flex flex-wrap gap-2">
                      {patient.allergies.length > 0 ? (
                        patient.allergies.map((a, i) => (
                          <Badge key={i} variant="destructive" className="text-xs">{a}</Badge>
                        ))
                      ) : (
                        <span className="text-sm text-muted-foreground">NKDA (No Known Drug Allergies)</span>
                      )}
                    </div>
                  </div>
                  <Separator />
                  <div>
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Current Medications</h4>
                    <div className="flex flex-wrap gap-2">
                      {patient.medications.length > 0 ? (
                        patient.medications.map((m, i) => (
                          <Badge key={i} variant="outline" className="text-xs font-mono">{m}</Badge>
                        ))
                      ) : (
                        <span className="text-sm text-muted-foreground">None reported</span>
                      )}
                    </div>
                  </div>
                  <Separator />
                  <div>
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Restrictions / Precautions</h4>
                    {patient.restrictions.length > 0 ? (
                      <ul className="space-y-1">
                        {patient.restrictions.map((r, i) => (
                          <li key={i} className="text-sm text-amber-400 flex items-start gap-2">
                            <FiAlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                            {r}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <span className="text-sm text-muted-foreground">None</span>
                    )}
                  </div>
                </CardContent>
              </CollapsibleContent>
            </Card>
          </Collapsible>

          {/* Prior Visit Notes */}
          {Array.isArray(patient.priorVisits) && patient.priorVisits.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-serif flex items-center gap-2">
                  <FiFileText className="w-4 h-4 text-accent" />
                  Prior Visit Notes
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {patient.priorVisits.map((visit, idx) => (
                  <PriorVisitCard key={idx} visit={visit} />
                ))}
              </CardContent>
            </Card>
          )}

          {/* Current Visit Section */}
          <Card className={finalized ? 'border-green-600/30' : 'border-accent/30'}>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg font-serif flex items-center gap-2">
                <FiEdit3 className="w-5 h-5 text-accent" />
                Current Visit
                {finalized && <FiLock className="w-4 h-4 text-green-400 ml-2" />}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Flags Alert */}
              {soapNote?.flags && soapNote.flags.trim() !== '' && (
                <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-3 flex items-start gap-3">
                  <FiAlertTriangle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-destructive">Clinical Alert</p>
                    <p className="text-sm text-foreground mt-1">{soapNote.flags}</p>
                  </div>
                </div>
              )}

              {/* Clinical Observations Input */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label className="text-sm font-semibold">Clinical Observations</Label>
                  <button className="min-w-[48px] min-h-[48px] flex items-center justify-center rounded-lg hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground" title="Voice dictation (placeholder)">
                    <FiMic className="w-5 h-5" />
                  </button>
                </div>
                <Textarea
                  placeholder="Enter clinical observations, findings, and notes from the examination..."
                  value={observations}
                  onChange={(e) => setObservations(e.target.value)}
                  className="min-h-[150px] bg-input border-border text-sm resize-y"
                  disabled={finalized}
                />
              </div>

              {/* Generate Button */}
              <Button
                onClick={handleGenerateNote}
                disabled={generating || !observations.trim() || finalized}
                className="min-h-[48px] w-full text-sm font-semibold bg-accent text-accent-foreground hover:bg-accent/80 disabled:opacity-50"
              >
                {generating ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Generating visit note...
                  </>
                ) : (
                  <>
                    <FiRefreshCw className="w-4 h-4 mr-2" />
                    Generate Visit Note
                  </>
                )}
              </Button>

              {/* Agent Error */}
              {agentError && (
                <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-3 flex items-start gap-3">
                  <FiAlertTriangle className="w-4 h-4 text-destructive flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-destructive">{agentError}</p>
                </div>
              )}

              {/* SOAP Note Output */}
              {soapNote && (
                <div className="space-y-4 mt-4">
                  {/* Note Header */}
                  {soapNote.noteHeader && (
                    <div className="bg-secondary/50 rounded-lg p-3 border border-border">
                      <p className="text-sm font-serif font-semibold text-foreground">{soapNote.noteHeader}</p>
                    </div>
                  )}

                  {/* S.O.A.P. Sections */}
                  <SOAPSection
                    label="S"
                    title="Subjective"
                    value={soapNote.subjective}
                    onChange={(val) => handleNoteChange('subjective', val)}
                    disabled={finalized}
                  />
                  <SOAPSection
                    label="O"
                    title="Objective"
                    value={soapNote.objective}
                    onChange={(val) => handleNoteChange('objective', val)}
                    disabled={finalized}
                  />
                  <SOAPSection
                    label="A"
                    title="Assessment"
                    value={soapNote.assessment}
                    onChange={(val) => handleNoteChange('assessment', val)}
                    disabled={finalized}
                  />
                  <SOAPSection
                    label="P"
                    title="Plan"
                    value={soapNote.plan}
                    onChange={(val) => handleNoteChange('plan', val)}
                    disabled={finalized}
                  />
                </div>
              )}

              {/* Finalize Section */}
              {soapNote && !finalized && (
                <div className="pt-4 border-t border-border">
                  <Button
                    onClick={openPinDialog}
                    variant="destructive"
                    className="min-h-[48px] w-full text-sm font-semibold"
                  >
                    <FiLock className="w-4 h-4 mr-2" />
                    Finalize Visit Note
                  </Button>
                  <p className="text-xs text-muted-foreground mt-2 text-center">
                    Finalizing will lock this note. This action cannot be undone.
                  </p>
                </div>
              )}

              {finalized && (
                <div className="pt-4 border-t border-border text-center">
                  <div className="flex items-center justify-center gap-2 text-green-400">
                    <FiLock className="w-5 h-5" />
                    <span className="text-sm font-semibold">Note Finalized</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">This note is locked and cannot be edited.</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Agent Info Section */}
          <Card className="border-border/50">
            <CardContent className="py-3 px-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full ${activeAgentId ? 'bg-amber-500 animate-pulse' : 'bg-green-500'}`} />
                  <div>
                    <p className="text-xs font-semibold text-foreground">Visit Note Drafting Agent</p>
                    <p className="text-xs text-muted-foreground font-mono">{VISIT_NOTE_AGENT_ID}</p>
                  </div>
                </div>
                <Badge variant="outline" className="text-xs">
                  {activeAgentId ? 'Processing' : 'Ready'}
                </Badge>
              </div>
            </CardContent>
          </Card>
        </div>
      </ScrollArea>

      {/* PIN Dialog */}
      <Dialog open={showPinDialog} onOpenChange={setShowPinDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-serif text-lg flex items-center gap-2">
              <FiLock className="w-5 h-5" />
              Finalize Visit Note
            </DialogTitle>
            <DialogDescription className="text-sm">
              Enter your 4-digit PIN to finalize. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-center gap-3 py-4">
            {[0, 1, 2, 3].map((i) => (
              <input
                key={i}
                ref={pinRefs[i]}
                type="password"
                inputMode="numeric"
                maxLength={1}
                value={pinDigits[i]}
                onChange={(e) => handlePinInput(i, e.target.value)}
                onKeyDown={(e) => handlePinKeyDown(i, e)}
                className="w-14 h-14 text-center text-2xl font-bold bg-input border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-accent text-foreground"
                autoFocus={i === 0}
              />
            ))}
          </div>
          {pinError && (
            <p className="text-sm text-destructive text-center">{pinError}</p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPinDialog(false)} className="min-h-[48px]">
              Cancel
            </Button>
            <Button
              onClick={handleFinalize}
              variant="destructive"
              disabled={pinDigits.some((d) => !d)}
              className="min-h-[48px]"
            >
              <FiLock className="w-4 h-4 mr-2" />
              Confirm Finalize
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ─── SOAP SECTION COMPONENT ────────────────────────────────────────────────────

function SOAPSection({
  label,
  title,
  value,
  onChange,
  disabled,
}: {
  label: string
  title: string
  value: string
  onChange: (val: string) => void
  disabled: boolean
}) {
  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden">
      <div className="flex items-center gap-2 px-3 py-2 bg-secondary/30 border-b border-border">
        <span className="w-7 h-7 rounded-md bg-accent text-accent-foreground flex items-center justify-center text-xs font-bold">{label}</span>
        <span className="text-sm font-semibold font-serif">{title}</span>
      </div>
      <div className="p-3">
        {disabled ? (
          <div className="text-sm text-foreground whitespace-pre-wrap">{renderMarkdown(value)}</div>
        ) : (
          <Textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="min-h-[100px] bg-transparent border-0 text-sm resize-y focus-visible:ring-0 p-0 shadow-none"
            disabled={disabled}
          />
        )}
      </div>
    </div>
  )
}

// ─── PRIOR VISIT CARD ──────────────────────────────────────────────────────────

function PriorVisitCard({ visit }: { visit: PriorVisit }) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="bg-secondary/30 border border-border rounded-lg overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full text-left px-4 py-3 flex items-center justify-between hover:bg-secondary/50 transition-colors min-h-[48px]"
      >
        <div>
          <p className="text-sm font-semibold text-foreground">{visit.noteHeader}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{visit.date} | {visit.provider}</p>
        </div>
        <FiChevronRight className={`w-4 h-4 text-muted-foreground transition-transform duration-200 flex-shrink-0 ${expanded ? 'rotate-90' : ''}`} />
      </button>
      {expanded && (
        <div className="px-4 pb-4 space-y-3 border-t border-border pt-3">
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Subjective</p>
            <p className="text-sm text-foreground">{visit.subjective}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Objective</p>
            <p className="text-sm text-foreground">{visit.objective}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Assessment</p>
            <p className="text-sm text-foreground">{visit.assessment}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Plan</p>
            <div className="text-sm text-foreground">{renderMarkdown(visit.plan)}</div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── MAIN PAGE ─────────────────────────────────────────────────────────────────

export default function Page() {
  const [currentView, setCurrentView] = useState<ViewType>('facilities')
  const [selectedFacility, setSelectedFacility] = useState<Facility | null>(null)
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null)
  const [clockedInFacilityId, setClockedInFacilityId] = useState<string | null>(null)
  const [clockInTime, setClockInTime] = useState<string | null>(null)
  const [sidebarExpanded, setSidebarExpanded] = useState(false)
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('synced')
  const [sampleMode, setSampleMode] = useState(false)

  // Online/offline detection
  useEffect(() => {
    const handleOnline = () => setSyncStatus('synced')
    const handleOffline = () => setSyncStatus('offline')
    if (typeof window !== 'undefined') {
      setSyncStatus(navigator.onLine ? 'synced' : 'offline')
      window.addEventListener('online', handleOnline)
      window.addEventListener('offline', handleOffline)
      return () => {
        window.removeEventListener('online', handleOnline)
        window.removeEventListener('offline', handleOffline)
      }
    }
  }, [])

  const handleClockIn = (facilityId: string) => {
    setClockedInFacilityId(facilityId)
    const facility = MOCK_FACILITIES.find((f) => f.id === facilityId) ?? null
    setSelectedFacility(facility)

    const now = new Date()
    const ptTime = now.toLocaleTimeString('en-US', { timeZone: 'America/Los_Angeles', hour: '2-digit', minute: '2-digit' })
    setClockInTime(ptTime)

    setSyncStatus('syncing')
    setTimeout(() => setSyncStatus('synced'), 1200)

    setCurrentView('roster')
  }

  const handleClockOut = () => {
    setClockedInFacilityId(null)
    setSelectedFacility(null)
    setSelectedPatient(null)
    setClockInTime(null)
    setCurrentView('facilities')
  }

  const handleSelectPatient = (patient: Patient) => {
    setSelectedPatient(patient)
    setCurrentView('patient')
  }

  const handleNavigate = (view: ViewType) => {
    if (view === 'facilities') {
      setCurrentView('facilities')
    } else if (view === 'roster') {
      if (clockedInFacilityId) {
        setCurrentView('roster')
      }
    } else if (view === 'patient') {
      if (selectedPatient) {
        setCurrentView('patient')
      }
    }
  }

  const facilityName = selectedFacility?.name ?? null
  const facilityPatients = MOCK_PATIENTS.filter((p) => p.facilityId === (selectedFacility?.id ?? ''))

  return (
    <ErrorBoundary>
      <div className="flex h-screen bg-background text-foreground overflow-hidden">
        {/* Sidebar */}
        <AppSidebar
          expanded={sidebarExpanded}
          onToggle={() => setSidebarExpanded((prev) => !prev)}
          currentView={currentView}
          onNavigate={handleNavigate}
        />

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <AppHeader
            facilityName={facilityName}
            clockedIn={!!clockedInFacilityId}
            clockInTime={clockInTime}
            syncStatus={syncStatus}
            sampleMode={sampleMode}
            onSampleToggle={setSampleMode}
          />

          <main className="flex-1 overflow-y-auto">
            {currentView === 'facilities' && (
              <FacilityScreen
                facilities={MOCK_FACILITIES}
                clockedInFacilityId={clockedInFacilityId}
                onClockIn={handleClockIn}
                onClockOut={handleClockOut}
              />
            )}

            {currentView === 'roster' && selectedFacility && (
              <RosterScreen
                patients={facilityPatients}
                facilityName={selectedFacility.name}
                clockInTime={clockInTime}
                onSelectPatient={handleSelectPatient}
                onBack={() => {
                  setCurrentView('facilities')
                }}
              />
            )}

            {currentView === 'patient' && selectedPatient && selectedFacility && (
              <PatientVisitScreen
                patient={selectedPatient}
                facilityName={selectedFacility.name}
                onBack={() => {
                  setCurrentView('roster')
                }}
                sampleMode={sampleMode}
              />
            )}
          </main>
        </div>
      </div>
    </ErrorBoundary>
  )
}
