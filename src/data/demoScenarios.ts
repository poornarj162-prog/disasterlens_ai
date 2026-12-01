import { DemoScenario } from '../types/assessment';

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: 'coastal-flood',
    title: 'Coastal Residential Storm Surge',
    shortLabel: 'Coastal Flood',
    imageryType: 'Low-Altitude Drone Survey',
    imageUrl: '/src/assets/images/demo_coastal_flood_aerial_1796098172546.jpg',
    summary:
      'Submerged residential corridor with two individuals visibly stranded on an elevated roof and multiple vehicles immobilized by floodwaters.',
    geoLocation: {
      latitude: 29.2794,
      longitude: -94.8256,
      altitudeMeters: 42,
      capturedAt: '2026-11-30T14:22:00Z',
      cameraModel: 'Demo UAV Sensor (Simulated)',
      source: 'simulated-demo',
      locationLabel: 'Simulated Demo Sector — Galveston Coastal Tract (No Live GNSS)',
      estimatedRadiusMeters: 350,
    },
    metadata: {
      fileName: 'demo_coastal_flood_aerial.jpg',
      mimeType: 'image/jpeg',
      width: 1408,
      height: 768,
      hasExifGps: false,
      cameraModel: 'Demonstration Sample Imagery',
    },
    baselineAssessment: {
      id: 'demo-assess-coastal',
      analysisSource: 'demonstration-baseline',
      analyzedAt: '2026-11-30T14:25:00Z',
      disasterType: 'Coastal Storm Surge / Urban Residential Flooding',
      overallSeverity: 'Critical',
      severityConfidence: 93,
      severitySummary:
        'Standing brown floodwaters cover the entire street grid and surrounding yards, isolating dozens of single-story homes and submerging ground-level vehicle access. Two individuals are visibly stranded on a porch roof, elevating immediate life-safety urgency.',
      affectedAreaSummary:
        'Multi-block residential neighborhood with continuous street-level inundation extending toward the coastline horizon.',
      estimatedAffectedPercent: 82,
      imageObservations:
        'Oblique aerial view showing two residential streets completely inundated with muddy floodwater. Approximately 20 passenger vehicles (sedans, SUVs, pickup trucks, minivans) are stranded or partially submerged along the submerged roadways and driveways. Two persons are standing upright on the pitched shingle roof of a corner residence adjacent to a blue-tarped neighbor roof.',
      detectedObjects: [
        {
          id: 'det-c-1',
          label: 'Stranded Residents on Roof',
          category: 'Person',
          count: 2,
          confidence: 94,
          condition: 'Exposed / Awaiting Extraction',
          notes: 'Two individuals standing on the front porch roofline of the center-right residence.',
          box2d: [405, 608, 498, 650],
        },
        {
          id: 'det-c-2',
          label: 'Occupied Corner Residence',
          category: 'Building',
          count: 1,
          confidence: 96,
          condition: 'Ground Level Flooded / Roof Occupied',
          notes: 'Single-story home with flooded porch perimeter; roof appears structurally intact.',
          box2d: [425, 535, 725, 862],
        },
        {
          id: 'det-c-3',
          label: 'Submerged Residential Vehicles',
          category: 'Vehicle',
          count: 18,
          confidence: 91,
          condition: 'Immobilized / Partially Submerged',
          notes: 'Sedans, minivans, SUVs, and pickup truck stranded across left and center roadways.',
          box2d: [598, 398, 712, 474],
        },
        {
          id: 'det-c-4',
          label: 'Blue-Tarped Neighboring Roof',
          category: 'Building',
          count: 1,
          confidence: 89,
          condition: 'Prior Roof Covering / Flooded Perimeter',
          notes: 'Adjacent residence fitted with blue protective sheeting and partial shingle loss.',
          box2d: [356, 452, 558, 706],
        },
        {
          id: 'det-c-5',
          label: 'Inundated Street Corridor',
          category: 'Flood Region',
          count: 1,
          confidence: 97,
          condition: 'Active Standing Floodwater',
          notes: 'Muddy water submerging asphalt lanes, curbs, and lower yard fences throughout the frame.',
          box2d: [320, 95, 985, 985],
        },
      ],
      infrastructureBreakdown: [
        {
          category: 'Residential Buildings',
          status: 'Severely Damaged / Flooded',
          affectedExtent: '25+ single-story residences visible in flood zone',
          explanation:
            'Water surrounds foundations and lower siding across all visible residential rows; one roof exhibits blue tarp repair.',
          confidence: 93,
        },
        {
          category: 'Roadways & Ground Access',
          status: 'Severely Damaged / Flooded',
          affectedExtent: '100% of visible neighborhood streets impassable',
          explanation:
            'Asphalt pavement is completely submerged beneath opaque floodwater, preventing standard wheeled ambulance or fire apparatus entry.',
          confidence: 97,
        },
        {
          category: 'Vehicles & Personal Transit',
          status: 'Severely Damaged / Flooded',
          affectedExtent: '18+ visibly stranded vehicles',
          explanation:
            'Passenger cars and trucks remain stalled at wheel-well to door-sill depth across streets and driveways.',
          confidence: 91,
        },
        {
          category: 'Overhead Utilities & Power',
          status: 'Partially Impacted',
          affectedExtent: 'Utility poles observed along upper-left corridor',
          explanation:
            'Standing water around pole bases creates potential energized-line hazards if feeders remain live.',
          confidence: 76,
        },
      ],
      recommendations: [
        {
          id: 'rec-c-1',
          priority: 'P1 - Immediate',
          title: 'Dispatch Shallow-Draft Rescue Boat to Corner Residence',
          unitType: 'Swift-Water / Flood Boat Rescue Team',
          actionSteps:
            'Deploy high-clearance flood craft or inflatable rescue boat along the main inundated street corridor to extract the two residents observed on the corner porch roof.',
          rationale:
            'Directly triggered by 2 confirmed persons standing on an isolated rooftop surrounded by impassable street-level floodwater.',
          linkedObservations: ['Stranded Residents on Roof', 'Occupied Corner Residence'],
          reviewStatus: 'Pending Review',
        },
        {
          id: 'rec-c-2',
          priority: 'P1 - Immediate',
          title: 'Coordinate Utility Feeder De-Energization Verification',
          unitType: 'Electric Utility Safety Liaison',
          actionSteps:
            'Confirm substation/feeder isolation along the flooded residential blocks before boat crews conduct close-proximity building approaches.',
          rationale:
            'Utility poles sit in standing floodwater along the upper-left corridor, creating electrocution risk for wading or boat rescue personnel.',
          linkedObservations: ['Inundated Street Corridor'],
          reviewStatus: 'Pending Review',
        },
        {
          id: 'rec-c-3',
          priority: 'P2 - Urgent',
          title: 'Conduct Secondary Door-to-Door Welfare Sweep',
          unitType: 'USAR Waterborne Search Sector',
          actionSteps:
            'Perform systematic house-by-house acoustic and visual checks on adjacent single-story homes, prioritizing structures with stalled driveway vehicles.',
          rationale:
            'At least 18 immobilized vehicles indicate residents may not have evacuated prior to storm surge cresting.',
          linkedObservations: ['Submerged Residential Vehicles', 'Blue-Tarped Neighboring Roof'],
          reviewStatus: 'Pending Review',
        },
        {
          id: 'rec-c-4',
          priority: 'P3 - Sustainment',
          title: 'Establish High-Ground Staging & Debris Clearance Plan',
          unitType: 'Public Works & Logistics',
          actionSteps:
            'Stage high-water transport trucks at the nearest dry arterial perimeter and schedule post-recession towing for stalled roadway vehicles.',
          rationale:
            'All visible neighborhood roadways are blocked by deep water and stalled vehicles, preventing standard logistics ingress.',
          linkedObservations: ['Inundated Street Corridor', 'Submerged Residential Vehicles'],
          reviewStatus: 'Pending Review',
        },
      ],
      limitations: [
        'Water depth cannot be precisely measured from oblique aerial imagery without ground gauge reference.',
        'Interior occupancy of surrounding homes with closed doors/windows cannot be confirmed visually.',
        'Simulated demonstration coordinates are shown because this sample image does not contain live field EXIF GNSS position (GPS / NavIC / other).',
      ],
    },
  },
  {
    id: 'bridge-washout',
    title: 'Riverine Highway Bridge Washout',
    shortLabel: 'Bridge Washout',
    imageryType: 'UAV Corridor Reconnaissance',
    imageUrl: '/src/assets/images/demo_bridge_washout_drone_1796098173482.jpg',
    summary:
      'Catastrophic collapse of a two-lane concrete bridge span over a swollen river with eroded abutments and halted commercial traffic.',
    geoLocation: {
      latitude: 35.5951,
      longitude: -82.5515,
      altitudeMeters: 68,
      capturedAt: '2026-11-30T11:05:00Z',
      cameraModel: 'Demo UAV Corridor Sensor (Simulated)',
      source: 'simulated-demo',
      locationLabel: 'Simulated Demo Sector — River Crossing Mile 14 (No Live GNSS)',
      estimatedRadiusMeters: 300,
    },
    metadata: {
      fileName: 'demo_bridge_washout_drone.jpg',
      mimeType: 'image/jpeg',
      width: 1408,
      height: 768,
      hasExifGps: false,
      cameraModel: 'Demonstration Sample Imagery',
    },
    baselineAssessment: {
      id: 'demo-assess-bridge',
      analysisSource: 'demonstration-baseline',
      analyzedAt: '2026-11-30T11:08:00Z',
      disasterType: 'Riverine Flash Flood / Critical Bridge Collapse',
      overallSeverity: 'Critical',
      severityConfidence: 96,
      severitySummary:
        'The center and east spans of a two-lane concrete highway bridge have collapsed directly into fast-moving floodwaters, accompanied by severe bank erosion at the far abutment. The crossing is 100% severed, trapping vehicles on the west approach.',
      affectedAreaSummary:
        'Two-lane regional highway crossing and adjacent muddy riverbanks heavily scoured by debris-laden flood flow.',
      estimatedAffectedPercent: 64,
      imageObservations:
        'High-angle aerial photo showing a severed two-lane concrete highway bridge over turbulent brown river water. The central deck slab has fractured and dropped into the channel while exposed concrete piers remain on the right bank amid severe soil washout. On the intact left deck, orange traffic cones mark the edge with one white box truck and two passenger sedans stopped behind the hazard zone.',
      detectedObjects: [
        {
          id: 'det-b-1',
          label: 'Collapsed Concrete Bridge Span',
          category: 'Infrastructure',
          count: 1,
          confidence: 98,
          condition: 'Destroyed / Dropped into Channel',
          notes: 'Fractured asphalt/concrete deck resting partially submerged in turbulent river rapids.',
          box2d: [455, 580, 635, 765],
        },
        {
          id: 'det-b-2',
          label: 'Eroded East Bridge Abutment',
          category: 'Infrastructure',
          count: 1,
          confidence: 94,
          condition: 'Severely Undermined / Mudslide Scour',
          notes: 'Exposed support piers and washed-out earth embankment beneath the right-side approach.',
          box2d: [345, 712, 535, 862],
        },
        {
          id: 'det-b-3',
          label: 'Halted Commercial Box Truck',
          category: 'Vehicle',
          count: 1,
          confidence: 95,
          condition: 'Stopped Before Collapse Edge',
          notes: 'White box truck stationary on the intact west approach deck behind traffic cones.',
          box2d: [508, 36, 642, 195],
        },
        {
          id: 'det-b-4',
          label: 'Halted Passenger Vehicles',
          category: 'Vehicle',
          count: 2,
          confidence: 93,
          condition: 'Stationary on West Approach',
          notes: 'One dark blue wagon/SUV and one silver sedan stopped safely ahead of the cones.',
          box2d: [592, 65, 742, 294],
        },
        {
          id: 'det-b-5',
          label: 'Swollen River Channel & Timber Debris',
          category: 'Flood Region',
          count: 1,
          confidence: 96,
          condition: 'High-Velocity Flood Flow',
          notes: 'Fast-moving silt-heavy current carrying uprooted trees along both embankments.',
          box2d: [160, 355, 980, 995],
        },
      ],
      infrastructureBreakdown: [
        {
          category: 'Bridges & Highway Crossings',
          status: 'Destroyed / Collapsed',
          affectedExtent: 'Primary 2-lane river span severed',
          explanation:
            'Center deck has collapsed into the river and east piers are undermined by severe embankment washout.',
          confidence: 98,
        },
        {
          category: 'Approach Roadways',
          status: 'Partially Impacted',
          affectedExtent: 'West deck intact but dead-ended; east edge undermined',
          explanation:
            'West approach currently supports stationary vehicles behind traffic cones; east approach shoulder shows active erosion.',
          confidence: 90,
        },
        {
          category: 'Vehicles & Freight',
          status: 'Partially Impacted',
          affectedExtent: '3 vehicles halted (1 box truck, 2 sedans)',
          explanation:
            'Vehicles are undamaged and positioned behind temporary orange cones, though trapped if rear egress is compromised.',
          confidence: 94,
        },
        {
          category: 'Riverbank & Slope Stability',
          status: 'Severely Damaged / Flooded',
          affectedExtent: 'Both banks scoured with fallen trees',
          explanation:
            'Heavy mudslides and uprooted timber indicate ongoing bank destabilization.',
          confidence: 92,
        },
      ],
      recommendations: [
        {
          id: 'rec-b-1',
          priority: 'P1 - Immediate',
          title: 'Enforce Hard Road Closure & Evacuate West Deck Vehicles',
          unitType: 'Highway Patrol / DOT Incident Unit',
          actionSteps:
            'Establish a hard barricade at least 150 meters upstream of the west abutment and guide the halted box truck and two passenger cars safely away from the unsupported bridge edge.',
          rationale:
            'Three vehicles remain parked on the cantilevered west bridge deck adjacent to an active structural failure and ongoing river scour.',
          linkedObservations: [
            'Halted Commercial Box Truck',
            'Halted Passenger Vehicles',
            'Collapsed Concrete Bridge Span',
          ],
          reviewStatus: 'Pending Review',
        },
        {
          id: 'rec-b-2',
          priority: 'P1 - Immediate',
          title: 'Reroute Emergency & Supply Convoys Around Severed Corridor',
          unitType: 'EOC Logistics & Traffic Management',
          actionSteps:
            'Mark this crossing impassable in regional dispatch routing and activate alternate river crossings for ambulances and relief trucks.',
          rationale:
            'Complete span collapse prevents any vehicle or foot crossing across the river channel.',
          linkedObservations: ['Collapsed Concrete Bridge Span', 'Eroded East Bridge Abutment'],
          reviewStatus: 'Pending Review',
        },
        {
          id: 'rec-b-3',
          priority: 'P2 - Urgent',
          title: 'Deploy Structural Bridge & Geotechnical Assessment Team',
          unitType: 'DOT Structural Engineering Unit',
          actionSteps:
            'Inspect stability of the standing west piers and east embankment soil once water velocity subsides before permitting heavy equipment near the banks.',
          rationale:
            'Severe erosion beneath the east abutment indicates potential progressive slope failure.',
          linkedObservations: ['Eroded East Bridge Abutment', 'Swollen River Channel & Timber Debris'],
          reviewStatus: 'Pending Review',
        },
      ],
      limitations: [
        'Subsurface pier scour below the turbulent waterline cannot be inspected from aerial photography.',
        'Upstream road condition behind the halted vehicles is outside the camera field of view.',
        'Simulated demonstration coordinates are displayed because no field EXIF GNSS position (GPS / NavIC / other) is embedded.',
      ],
    },
  },
  {
    id: 'urban-collapse',
    title: 'Urban Commercial Structural Collapse',
    shortLabel: 'Urban Collapse',
    imageryType: 'Urban Tactical Drone View',
    imageUrl: '/src/assets/images/demo_urban_damage_aerial_1796098173840.jpg',
    summary:
      'Corner structural failure of a four-story commercial building spilling heavy masonry rubble onto the avenue with active emergency staging nearby.',
    geoLocation: {
      latitude: 35.1495,
      longitude: -90.049,
      altitudeMeters: 54,
      capturedAt: '2026-11-30T09:40:00Z',
      cameraModel: 'Demo Tactical Quadcopter (Simulated)',
      source: 'simulated-demo',
      locationLabel: 'Simulated Demo Sector — Downtown Commercial Grid (No Live GNSS)',
      estimatedRadiusMeters: 220,
    },
    metadata: {
      fileName: 'demo_urban_damage_aerial.jpg',
      mimeType: 'image/jpeg',
      width: 1408,
      height: 768,
      hasExifGps: false,
      cameraModel: 'Demonstration Sample Imagery',
    },
    baselineAssessment: {
      id: 'demo-assess-urban',
      analysisSource: 'demonstration-baseline',
      analyzedAt: '2026-11-30T09:44:00Z',
      disasterType: 'Urban Structural Collapse / Arterial Obstruction',
      overallSeverity: 'Severe',
      severityConfidence: 95,
      severitySummary:
        'The southeast corner of a four-story masonry and concrete commercial building has suffered a progressive multi-floor collapse, depositing heavy rubble across the sidewalk and adjacent traffic lanes. Emergency vehicles and responders have established an active staging zone on the clear eastern avenue.',
      affectedAreaSummary:
        'One primary commercial corner building, one blocked urban arterial lane segment, and adjacent sidewalk utility corridors.',
      estimatedAffectedPercent: 38,
      imageObservations:
        'Oblique aerial view of a downtown commercial block. A four-story brick-and-concrete building shows severe corner collapse across floors 2 through 4, with concrete slabs and brick debris covering the street corner. Dust-covered parked vehicles line the left curb alongside overhead power poles. To the right, multiple fire engines, ambulances, police cruisers, a white command canopy, and uniformed responders are staged in a clear intersection.',
      detectedObjects: [
        {
          id: 'det-u-1',
          label: 'Collapsed Commercial Building Corner',
          category: 'Building',
          count: 1,
          confidence: 97,
          condition: 'Partial Multi-Story Collapse',
          notes: 'Upper floors and roof corner pancakes onto ground-level piers; remaining facade unstable.',
          box2d: [88, 315, 610, 756],
        },
        {
          id: 'det-u-2',
          label: 'Street Masonry & Concrete Rubble',
          category: 'Debris / Hazard',
          count: 1,
          confidence: 96,
          condition: 'Roadway Blocked',
          notes: 'Dense concrete slabs, rebar, and brick blocking the corner sidewalk and adjacent traffic lanes.',
          box2d: [480, 398, 705, 650],
        },
        {
          id: 'det-u-3',
          label: 'Emergency Response Vehicles',
          category: 'Vehicle',
          count: 11,
          confidence: 95,
          condition: 'Active Staging on Clear Avenue',
          notes: 'Fire apparatus, ambulances, and law enforcement units staged east of the collapse perimeter.',
          box2d: [358, 708, 665, 995],
        },
        {
          id: 'det-u-4',
          label: 'Staged Responders & Command Tent',
          category: 'Person',
          count: 14,
          confidence: 88,
          condition: 'Operational / Staged Outside Exclusion Zone',
          notes: 'High-visibility responders near white command tent and intersection traffic lanes.',
          box2d: [450, 785, 680, 945],
        },
        {
          id: 'det-u-5',
          label: 'Dust-Coated Parked Vehicles',
          category: 'Vehicle',
          count: 9,
          confidence: 90,
          condition: 'Debris-Impacted / Immobilized',
          notes: 'Yellow van and passenger vehicles parked along the west curb near fallen fragments.',
          box2d: [505, 108, 808, 295],
        },
        {
          id: 'det-u-6',
          label: 'Overhead Utility Poles & Lines',
          category: 'Infrastructure',
          count: 3,
          confidence: 87,
          condition: 'Exposed Near Debris Field',
          notes: 'Timber utility poles and distribution lines running parallel to the dust-covered west curb.',
          box2d: [425, 228, 865, 345],
        },
      ],
      infrastructureBreakdown: [
        {
          category: 'Commercial Buildings',
          status: 'Destroyed / Collapsed',
          affectedExtent: '1 four-story corner structure partially collapsed',
          explanation:
            'Three upper stories of the corner bay have failed completely, creating high risk of secondary overhang collapse.',
          confidence: 97,
        },
        {
          category: 'Urban Roadways & Intersections',
          status: 'Partially Impacted',
          affectedExtent: 'Corner avenue blocked; eastern intersection clear',
          explanation:
            'Rubble blocks the south/west corner lanes, whereas the eastern avenue remains unobstructed for emergency staging.',
          confidence: 95,
        },
        {
          category: 'Power & Utility Lines',
          status: 'Partially Impacted',
          affectedExtent: '3 poles adjacent to debris scatter',
          explanation:
            'Overhead cables run directly past the left-side debris zone and require tension/insulation inspection.',
          confidence: 84,
        },
        {
          category: 'Emergency Staging Access',
          status: 'Passable / Intact',
          affectedExtent: 'Eastern 4-lane corridor open',
          explanation:
            'Apparatus and ambulances already have unobstructed access from the east.',
          confidence: 96,
        },
      ],
      recommendations: [
        {
          id: 'rec-u-1',
          priority: 'P1 - Immediate',
          title: 'Maintain Strict Collapse Exclusion Perimeter & Shoring',
          unitType: 'USAR Heavy Rescue & Structural Specialist',
          actionSteps:
            'Keep non-essential personnel outside the rubble fall-zone and perform laser/visual stability monitoring of the overhanging fourth-floor slab before interior void search.',
          rationale:
            'Upper concrete slabs remain suspended above the corner bay, posing immediate secondary-collapse danger.',
          linkedObservations: ['Collapsed Commercial Building Corner', 'Street Masonry & Concrete Rubble'],
          reviewStatus: 'Pending Review',
        },
        {
          id: 'rec-u-2',
          priority: 'P1 - Immediate',
          title: 'Verify Gas & Overhead Electric Isolation Around West Curb',
          unitType: 'Municipal Utility Emergency Crew',
          actionSteps:
            'Isolate gas mains feeding the damaged corner building and confirm line safety on the west-side overhead utility poles before heavy debris removal.',
          rationale:
            'Overhead utility lines and building service connections sit directly adjacent to heavy masonry debris and dust-coated vehicles.',
          linkedObservations: ['Overhead Utility Poles & Lines', 'Dust-Coated Parked Vehicles'],
          reviewStatus: 'Pending Review',
        },
        {
          id: 'rec-u-3',
          priority: 'P2 - Urgent',
          title: 'Preserve Clear Eastern Ingress Lane for Ambulance Turnaround',
          unitType: 'Incident Traffic Control',
          actionSteps:
            'Keep at least two lanes on the eastern intersection continuously clear for outgoing medical transport and incoming heavy crane/shoring equipment.',
          rationale:
            'Eleven emergency vehicles are already staged on the eastern avenue; maintaining a dedicated egress lane prevents staging gridlock.',
          linkedObservations: ['Emergency Response Vehicles', 'Staged Responders & Command Tent'],
          reviewStatus: 'Pending Review',
        },
      ],
      limitations: [
        'Interior void spaces beneath collapsed concrete slabs cannot be assessed for trapped occupants from exterior aerial imagery.',
        'Subsurface gas and water main integrity beneath the rubble pile is unobservable.',
        'Simulated demonstration coordinates are used because this sample file lacks embedded field EXIF GNSS position (GPS / NavIC / other).',
      ],
    },
  },
];
