// Standard public OpenMC textbook presets + Blank Canvas startup factory.
// Contains zero confidential project data.

export function createBlankProject() {
  return {
    meta: {
      name: 'Untitled OpenMC Model',
      version: '1.0'
    },
    materials: [],
    shapes: [],
    lattice: {
      enabled: false,
      name: 'core_lattice',
      rows: 3,
      cols: 3,
      pitchX: 1.26,
      pitchY: 1.26,
      lengthZ: 12.0,
      outerMaterialId: null,
      boundShapeId: null,
      universes: [
        { key: 'F', name: 'Fuel Pin', color: '#EF4444', shapeIds: [] },
        { key: 'W', name: 'Water Guide', color: '#38BDF8', shapeIds: [] }
      ],
      grid: [
        ['F', 'F', 'F'],
        ['F', 'W', 'F'],
        ['F', 'F', 'F']
      ]
    },
    settings: {
      runMode: 'eigenvalue',
      batches: 100,
      inactive: 20,
      particles: 10000,
      temperature: 293.6,
      temperatureMethod: 'interpolation',
      photonTransport: false,
      entropyMesh: true,
      entropyShape: [5, 5, 5],
      includePlots: true
    },
    source: {
      enabled: true,
      spaceType: 'box', // 'box' | 'point' | 'cylinder'
      center: [0, 0, 0],
      halfWidths: [1.0, 1.0, 5.0],
      radius: 0.5,
      height: 5.0,
      energyType: 'watt', // 'watt' | 'discrete' | 'tabular_histogram'
      discreteEnergyMeV: 2.0,
      tabularEnergies: '0.1e6, 1.0e6, 2.0e6, 5.0e6, 10.0e6',
      tabularProbs: '0.0, 0.25, 0.45, 0.22, 0.08',
      strength: 1.0,
      particle: 'neutron',
      angleType: 'isotropic',
      onlyFissionable: true
    },
    tallies: [],
    ui: {
      activeTab: 'geometry',
      selectedShapeId: null,
      paintKey: 'F'
    },
    view: {
      plane2d: 'xy',
      slicePos: 0,
      showSource2d: true,
      mode3d: 'solid',
      clipEnabled: false,
      clipAxis: 'z',
      clipPos: 0
    }
  };
}

export const PRESETS = {
  blank: {
    label: 'Blank Canvas',
    build: createBlankProject
  },

  pwr_pin: {
    label: 'PWR Fuel Pin Cell (Eigenvalue)',
    build: () => ({
      ...createBlankProject(),
      meta: { name: 'PWR Fuel Pin Cell', version: '1.0' },
      materials: [
        {
          id: 'mat_uo2',
          name: 'UO2 Fuel (3.5% LEU)',
          density: 10.4,
          densityUnit: 'g/cm3',
          temperature: 600.0,
          hex: '#EF4444',
          opacity: 1.0,
          sab: ['c_U_in_UO2', 'c_O_in_UO2'],
          components: [
            { kind: 'nuclide', name: 'U235', value: 0.035, percentType: 'ao' },
            { kind: 'nuclide', name: 'U238', value: 0.965, percentType: 'ao' },
            { kind: 'element', name: 'O', value: 2.0, percentType: 'ao' }
          ]
        },
        {
          id: 'mat_he',
          name: 'Helium Gap',
          density: 0.000178,
          densityUnit: 'g/cm3',
          temperature: 600.0,
          hex: '#FEF08A',
          opacity: 0.55,
          sab: [],
          components: [{ kind: 'element', name: 'He', value: 1.0, percentType: 'ao' }]
        },
        {
          id: 'mat_zirc4',
          name: 'Zircaloy-4 Clad',
          density: 6.56,
          densityUnit: 'g/cm3',
          temperature: 560.0,
          hex: '#94A3B8',
          opacity: 0.85,
          sab: [],
          components: [
            { kind: 'element', name: 'Zr', value: 0.9823, percentType: 'wo' },
            { kind: 'element', name: 'Sn', value: 0.0145, percentType: 'wo' },
            { kind: 'element', name: 'Fe', value: 0.0021, percentType: 'wo' },
            { kind: 'element', name: 'Cr', value: 0.0011, percentType: 'wo' }
          ]
        },
        {
          id: 'mat_h2o',
          name: 'Light Water Moderator',
          density: 0.74,
          densityUnit: 'g/cm3',
          temperature: 560.0,
          hex: '#38BDF8',
          opacity: 0.30,
          sab: ['c_H_in_H2O'],
          components: [
            { kind: 'element', name: 'H', value: 2.0, percentType: 'ao' },
            { kind: 'element', name: 'O', value: 1.0, percentType: 'ao' }
          ]
        }
      ],
      shapes: [
        {
          id: 'shp_pellet',
          name: 'Fuel Pellet',
          type: 'cylinder',
          materialId: 'mat_uo2',
          universe: 'root',
          boundaryType: 'transmission',
          autoNest: true,
          params: { axis: 'z', x0: 0, y0: 0, z0: 0, r: 0.4096, length: 10.0 }
        },
        {
          id: 'shp_gap',
          name: 'Helium Gap',
          type: 'cyl_shell',
          materialId: 'mat_he',
          universe: 'root',
          boundaryType: 'transmission',
          autoNest: true,
          params: { axis: 'z', x0: 0, y0: 0, z0: 0, rIn: 0.4096, rOut: 0.4178, length: 10.0 }
        },
        {
          id: 'shp_clad',
          name: 'Zircaloy Cladding',
          type: 'cyl_shell',
          materialId: 'mat_zirc4',
          universe: 'root',
          boundaryType: 'transmission',
          autoNest: true,
          params: { axis: 'z', x0: 0, y0: 0, z0: 0, rIn: 0.4178, rOut: 0.4750, length: 10.0 }
        },
        {
          id: 'shp_mod',
          name: 'Unit Cell Water',
          type: 'box',
          materialId: 'mat_h2o',
          universe: 'root',
          boundaryType: 'reflective',
          autoNest: true,
          params: { x0: 0, y0: 0, z0: 0, wx: 1.26, wy: 1.26, wz: 10.0 }
        }
      ],
      settings: {
        runMode: 'eigenvalue',
        batches: 100,
        inactive: 20,
        particles: 10000,
        temperature: 560.0,
        temperatureMethod: 'interpolation',
        photonTransport: false,
        entropyMesh: true,
        entropyShape: [4, 4, 4],
        includePlots: true
      },
      source: {
        enabled: true,
        spaceType: 'box',
        center: [0, 0, 0],
        halfWidths: [0.41, 0.41, 5.0],
        radius: 0.41,
        height: 10.0,
        energyType: 'watt',
        discreteEnergyMeV: 2.0,
        tabularEnergies: '0.1e6, 1.0e6, 2.0e6, 5.0e6',
        tabularProbs: '0.0, 0.3, 0.5, 0.2',
        strength: 1.0,
        particle: 'neutron',
        angleType: 'isotropic',
        onlyFissionable: true
      },
      tallies: [
        {
          id: 'tal_1',
          name: 'Pin Reaction Rates',
          scores: ['flux', 'fission', 'absorption'],
          filterType: 'cell',
          targetShapeId: 'shp_pellet',
          energyGroups: true
        }
      ],
      ui: { activeTab: 'geometry', selectedShapeId: 'shp_pellet', paintKey: 'F' }
    })
  },

  lattice_3x3: {
    label: '3×3 Fuel Assembly Lattice (Water Tank)',
    build: () => ({
      ...createBlankProject(),
      meta: { name: '3x3 Assembly in Water Tank', version: '1.0' },
      materials: [
        {
          id: 'mat_uo2',
          name: 'UO2 Fuel (4.5% LEU)',
          density: 10.4,
          densityUnit: 'g/cm3',
          temperature: 293.6,
          hex: '#EF4444',
          opacity: 1.0,
          sab: [],
          components: [
            { kind: 'nuclide', name: 'U235', value: 0.045, percentType: 'ao' },
            { kind: 'nuclide', name: 'U238', value: 0.955, percentType: 'ao' },
            { kind: 'element', name: 'O', value: 2.0, percentType: 'ao' }
          ]
        },
        {
          id: 'mat_zr',
          name: 'Zircaloy-4 Clad',
          density: 6.56,
          densityUnit: 'g/cm3',
          temperature: 293.6,
          hex: '#94A3B8',
          opacity: 0.85,
          sab: [],
          components: [{ kind: 'element', name: 'Zr', value: 1.0, percentType: 'wo' }]
        },
        {
          id: 'mat_b4c',
          name: 'B4C Control Rod',
          density: 2.52,
          densityUnit: 'g/cm3',
          temperature: 293.6,
          hex: '#10B981',
          opacity: 1.0,
          sab: [],
          components: [
            { kind: 'element', name: 'B', value: 4.0, percentType: 'ao' },
            { kind: 'element', name: 'C', value: 1.0, percentType: 'ao' }
          ]
        },
        {
          id: 'mat_h2o',
          name: 'Light Water',
          density: 0.997,
          densityUnit: 'g/cm3',
          temperature: 293.6,
          hex: '#38BDF8',
          opacity: 0.25,
          sab: ['c_H_in_H2O'],
          components: [
            { kind: 'element', name: 'H', value: 2.0, percentType: 'ao' },
            { kind: 'element', name: 'O', value: 1.0, percentType: 'ao' }
          ]
        },
        {
          id: 'mat_ss',
          name: 'SS-304 Tank Wall',
          density: 8.03,
          densityUnit: 'g/cm3',
          temperature: 293.6,
          hex: '#64748B',
          opacity: 0.65,
          sab: [],
          components: [
            { kind: 'element', name: 'Fe', value: 0.69, percentType: 'wo' },
            { kind: 'element', name: 'Cr', value: 0.19, percentType: 'wo' },
            { kind: 'element', name: 'Ni', value: 0.10, percentType: 'wo' },
            { kind: 'element', name: 'Mn', value: 0.02, percentType: 'wo' }
          ]
        }
      ],
      shapes: [
        {
          id: 'shp_pin_fuel',
          name: 'Pin Fuel Meat',
          type: 'cylinder',
          materialId: 'mat_uo2',
          universe: 'u_fuel',
          boundaryType: 'transmission',
          autoNest: true,
          params: { axis: 'z', x0: 0, y0: 0, z0: 0, r: 0.42, length: 12.0 }
        },
        {
          id: 'shp_pin_clad',
          name: 'Pin Cladding',
          type: 'cyl_shell',
          materialId: 'mat_zr',
          universe: 'u_fuel',
          boundaryType: 'transmission',
          autoNest: true,
          params: { axis: 'z', x0: 0, y0: 0, z0: 0, rIn: 0.42, rOut: 0.48, length: 12.0 }
        },
        {
          id: 'shp_ctrl_rod',
          name: 'B4C Absorber',
          type: 'cylinder',
          materialId: 'mat_b4c',
          universe: 'u_ctrl',
          boundaryType: 'transmission',
          autoNest: true,
          params: { axis: 'z', x0: 0, y0: 0, z0: 0, r: 0.45, length: 12.0 }
        },
        {
          id: 'shp_water_ref',
          name: 'Water Reflector Pool',
          type: 'cylinder',
          materialId: 'mat_h2o',
          universe: 'root',
          boundaryType: 'transmission',
          autoNest: true,
          params: { axis: 'z', x0: 0, y0: 0, z0: 0, r: 5.5, length: 16.0 }
        },
        {
          id: 'shp_tank_wall',
          name: 'Tank SS-304 Wall',
          type: 'cyl_shell',
          materialId: 'mat_ss',
          universe: 'root',
          boundaryType: 'vacuum',
          autoNest: true,
          params: { axis: 'z', x0: 0, y0: 0, z0: 0, rIn: 5.5, rOut: 6.0, length: 16.0 }
        }
      ],
      lattice: {
        enabled: true,
        name: 'assembly_3x3',
        rows: 3,
        cols: 3,
        pitchX: 1.4,
        pitchY: 1.4,
        lengthZ: 12.0,
        outerMaterialId: 'mat_h2o',
        boundShapeId: 'shp_water_ref',
        universes: [
          { key: 'F', name: 'Fuel Pin (u_fuel)', color: '#EF4444', universeId: 'u_fuel' },
          { key: 'C', name: 'Control Rod (u_ctrl)', color: '#10B981', universeId: 'u_ctrl' },
          { key: 'W', name: 'Water Channel', color: '#38BDF8', universeId: 'u_water' }
        ],
        grid: [
          ['F', 'F', 'F'],
          ['F', 'C', 'F'],
          ['F', 'F', 'F']
        ]
      },
      settings: {
        runMode: 'eigenvalue',
        batches: 120,
        inactive: 25,
        particles: 15000,
        temperature: 293.6,
        temperatureMethod: 'interpolation',
        photonTransport: false,
        entropyMesh: true,
        entropyShape: [6, 6, 4],
        includePlots: true
      },
      source: {
        enabled: true,
        spaceType: 'box',
        center: [0, 0, 0],
        halfWidths: [2.1, 2.1, 6.0],
        radius: 2.1,
        height: 12.0,
        energyType: 'watt',
        discreteEnergyMeV: 2.0,
        tabularEnergies: '0.1e6, 1.0e6, 2.0e6, 5.0e6',
        tabularProbs: '0.0, 0.3, 0.5, 0.2',
        strength: 1.0,
        particle: 'neutron',
        angleType: 'isotropic',
        onlyFissionable: true
      },
      tallies: [
        {
          id: 'tal_mesh',
          name: 'Core 2D Flux Mesh',
          scores: ['flux', 'fission'],
          filterType: 'mesh',
          meshShape: [15, 15, 1],
          energyGroups: true
        }
      ],
      ui: { activeTab: 'lattices', selectedShapeId: 'shp_pin_fuel', paintKey: 'F' }
    })
  },

  godiva_sphere: {
    label: 'Godiva Bare HEU Sphere',
    build: () => ({
      ...createBlankProject(),
      meta: { name: 'Godiva Bare HEU Sphere', version: '1.0' },
      materials: [
        {
          id: 'mat_heu',
          name: 'HEU Metal (93.7% U235)',
          density: 18.74,
          densityUnit: 'g/cm3',
          temperature: 293.6,
          hex: '#F97316',
          opacity: 1.0,
          sab: [],
          components: [
            { kind: 'nuclide', name: 'U234', value: 0.0102, percentType: 'wo' },
            { kind: 'nuclide', name: 'U235', value: 0.9371, percentType: 'wo' },
            { kind: 'nuclide', name: 'U238', value: 0.0527, percentType: 'wo' }
          ]
        }
      ],
      shapes: [
        {
          id: 'shp_godiva',
          name: 'Godiva Bare Sphere',
          type: 'sphere',
          materialId: 'mat_heu',
          universe: 'root',
          boundaryType: 'vacuum',
          autoNest: true,
          params: { x0: 0, y0: 0, z0: 0, r: 8.7407 }
        }
      ],
      settings: {
        runMode: 'eigenvalue',
        batches: 150,
        inactive: 30,
        particles: 20000,
        temperature: 293.6,
        temperatureMethod: 'interpolation',
        photonTransport: false,
        entropyMesh: false,
        entropyShape: [4, 4, 4],
        includePlots: true
      },
      source: {
        enabled: true,
        spaceType: 'box',
        center: [0, 0, 0],
        halfWidths: [5.0, 5.0, 5.0],
        radius: 5.0,
        height: 10.0,
        energyType: 'watt',
        discreteEnergyMeV: 2.0,
        tabularEnergies: '0.1e6, 1.0e6, 2.0e6, 5.0e6',
        tabularProbs: '0.0, 0.3, 0.5, 0.2',
        strength: 1.0,
        particle: 'neutron',
        angleType: 'isotropic',
        onlyFissionable: true
      },
      tallies: [
        {
          id: 'tal_godiva',
          name: 'Fission Spectrum Check',
          scores: ['flux', 'fission', 'nu-fission'],
          filterType: 'cell',
          targetShapeId: 'shp_godiva',
          energyGroups: true
        }
      ],
      ui: { activeTab: 'geometry', selectedShapeId: 'shp_godiva', paintKey: 'F' }
    })
  },

  fixed_source_shield: {
    label: 'Fixed-Source Shielded Capsule',
    build: () => ({
      ...createBlankProject(),
      meta: { name: 'Fixed-Source Shielded Capsule', version: '1.0' },
      materials: [
        {
          id: 'mat_src',
          name: 'Source Matrix (Be)',
          density: 1.848,
          densityUnit: 'g/cm3',
          temperature: 293.6,
          hex: '#F59E0B',
          opacity: 1.0,
          sab: ['c_Be_metal'],
          components: [{ kind: 'nuclide', name: 'Be9', value: 1.0, percentType: 'wo' }]
        },
        {
          id: 'mat_ss',
          name: 'SS-304 Capsule & Tank',
          density: 8.03,
          densityUnit: 'g/cm3',
          temperature: 293.6,
          hex: '#64748B',
          opacity: 0.78,
          sab: [],
          components: [
            { kind: 'element', name: 'Fe', value: 0.69, percentType: 'wo' },
            { kind: 'element', name: 'Cr', value: 0.19, percentType: 'wo' },
            { kind: 'element', name: 'Ni', value: 0.10, percentType: 'wo' },
            { kind: 'element', name: 'Mn', value: 0.02, percentType: 'wo' }
          ]
        },
        {
          id: 'mat_water',
          name: 'Water Shielding',
          density: 0.997,
          densityUnit: 'g/cm3',
          temperature: 293.6,
          hex: '#38BDF8',
          opacity: 0.30,
          sab: ['c_H_in_H2O'],
          components: [
            { kind: 'element', name: 'H', value: 2.0, percentType: 'ao' },
            { kind: 'element', name: 'O', value: 1.0, percentType: 'ao' }
          ]
        },
        {
          id: 'mat_pb',
          name: 'Lead Biological Shield',
          density: 11.34,
          densityUnit: 'g/cm3',
          temperature: 293.6,
          hex: '#475569',
          opacity: 0.65,
          sab: [],
          components: [{ kind: 'element', name: 'Pb', value: 1.0, percentType: 'wo' }]
        }
      ],
      shapes: [
        {
          id: 'shp_src',
          name: 'Source Active Core',
          type: 'cylinder',
          materialId: 'mat_src',
          universe: 'root',
          boundaryType: 'transmission',
          autoNest: true,
          params: { axis: 'z', x0: 0, y0: 0, z0: 0, r: 0.9, length: 6.0 }
        },
        {
          id: 'shp_cap',
          name: 'Steel Capsule',
          type: 'cyl_shell',
          materialId: 'mat_ss',
          universe: 'root',
          boundaryType: 'transmission',
          autoNest: true,
          params: { axis: 'z', x0: 0, y0: 0, z0: 0, rIn: 0.9, rOut: 1.35, length: 8.0 }
        },
        {
          id: 'shp_h2o',
          name: 'Water Moderator Tank',
          type: 'cylinder',
          materialId: 'mat_water',
          universe: 'root',
          boundaryType: 'transmission',
          autoNest: true,
          params: { axis: 'z', x0: 0, y0: 0, z0: 0, r: 12.0, length: 24.0 }
        },
        {
          id: 'shp_pb',
          name: 'Outer Lead Shield',
          type: 'cyl_shell',
          materialId: 'mat_pb',
          universe: 'root',
          boundaryType: 'vacuum',
          autoNest: true,
          params: { axis: 'z', x0: 0, y0: 0, z0: 0, rIn: 12.0, rOut: 15.0, length: 24.0 }
        }
      ],
      settings: {
        runMode: 'fixed source',
        batches: 40,
        inactive: 0,
        particles: 25000,
        temperature: 293.6,
        temperatureMethod: 'interpolation',
        photonTransport: true,
        entropyMesh: false,
        entropyShape: [4, 4, 4],
        includePlots: true
      },
      source: {
        enabled: true,
        spaceType: 'cylinder',
        center: [0, 0, 0],
        halfWidths: [0.9, 0.9, 3.0],
        radius: 0.9,
        height: 6.0,
        energyType: 'discrete',
        discreteEnergyMeV: 4.5,
        tabularEnergies: '0.1e6, 1.0e6, 3.0e6, 5.0e6, 10.0e6',
        tabularProbs: '0.0, 0.25, 0.40, 0.25, 0.10',
        strength: 1.0e7,
        particle: 'neutron',
        angleType: 'isotropic',
        onlyFissionable: false
      },
      tallies: [
        {
          id: 'tal_shield',
          name: 'Outer Shield Leakage Flux',
          scores: ['flux', 'heating'],
          filterType: 'cell',
          targetShapeId: 'shp_pb',
          energyGroups: true
        }
      ],
      ui: { activeTab: 'settings', selectedShapeId: 'shp_src', paintKey: 'F' }
    })
  },

  tokamak_torus: {
    label: 'Tokamak Torus Blanket (ZTorus + Sphere)',
    build: () => ({
      ...createBlankProject(),
      meta: { name: 'Tokamak ZTorus Blanket & Shield', version: '1.0' },
      materials: [
        {
          id: 'mat_plasma',
          name: 'D-T Plasma Cavity',
          density: 0.0001,
          densityUnit: 'g/cm3',
          temperature: 600.0,
          hex: '#F472B6',
          opacity: 0.75,
          sab: [],
          components: [
            { kind: 'nuclide', name: 'H2', value: 0.5, percentType: 'ao' },
            { kind: 'nuclide', name: 'H3', value: 0.5, percentType: 'ao' }
          ]
        },
        {
          id: 'mat_blanket',
          name: 'Li-Pb Breeding Blanket',
          density: 9.4,
          densityUnit: 'g/cm3',
          temperature: 600.0,
          hex: '#38BDF8',
          opacity: 0.5,
          sab: [],
          components: [
            { kind: 'element', name: 'Pb', value: 0.83, percentType: 'ao' },
            { kind: 'element', name: 'Li', value: 0.17, percentType: 'ao' }
          ]
        },
        {
          id: 'mat_vessel',
          name: 'SS-304 Cryostat Sphere',
          density: 8.0,
          densityUnit: 'g/cm3',
          temperature: 293.6,
          hex: '#475569',
          opacity: 0.22,
          sab: [],
          components: [
            { kind: 'element', name: 'Fe', value: 0.70, percentType: 'wo' },
            { kind: 'element', name: 'Cr', value: 0.19, percentType: 'wo' },
            { kind: 'element', name: 'Ni', value: 0.10, percentType: 'wo' },
            { kind: 'element', name: 'Mn', value: 0.01, percentType: 'wo' }
          ]
        }
      ],
      shapes: [
        {
          id: 'shp_tor_core',
          name: 'Plasma Torus',
          type: 'torus',
          materialId: 'mat_plasma',
          universe: 'root',
          boundaryType: 'transmission',
          autoNest: false,
          params: { axis: 'z', x0: 0, y0: 0, z0: 0, a: 6.0, b: 1.4, c: 1.4 }
        },
        {
          id: 'shp_tor_blanket',
          name: 'Breeding Blanket Torus',
          type: 'torus',
          materialId: 'mat_blanket',
          universe: 'root',
          boundaryType: 'transmission',
          autoNest: true,
          params: { axis: 'z', x0: 0, y0: 0, z0: 0, a: 6.0, b: 2.3, c: 2.3 }
        },
        {
          id: 'shp_cryo',
          name: 'Cryostat Boundary Sphere',
          type: 'sphere',
          materialId: 'mat_vessel',
          universe: 'root',
          boundaryType: 'vacuum',
          autoNest: true,
          params: { x0: 0, y0: 0, z0: 0, r: 10.5 }
        }
      ],
      settings: {
        runMode: 'fixed source',
        batches: 25,
        inactive: 0,
        particles: 20000,
        temperature: 600.0,
        temperatureMethod: 'interpolation',
        photonTransport: true,
        entropyMesh: false,
        entropyShape: [4, 4, 4],
        includePlots: true
      },
      source: {
        enabled: true,
        spaceType: 'point',
        center: [6.0, 0, 0],
        halfWidths: [0.5, 0.5, 0.5],
        radius: 0.5,
        height: 1.0,
        energyType: 'discrete',
        discreteEnergyMeV: 14.1,
        tabularEnergies: '0.1e6, 1.0e6, 14.1e6',
        tabularProbs: '0.0, 0.1, 0.9',
        strength: 1.0e18,
        particle: 'neutron',
        angleType: 'isotropic',
        onlyFissionable: false
      },
      tallies: [
        {
          id: 'tal_tbr',
          name: 'Blanket Heating & Flux',
          scores: ['flux', 'heating', 'absorption'],
          filterType: 'cell',
          targetShapeId: 'shp_tor_blanket',
          particleFilter: 'neutron',
          energyGroups: true
        }
      ],
      ui: { activeTab: 'geometry', selectedShapeId: 'shp_tor_core', paintKey: 'F' }
    })
  }
};
