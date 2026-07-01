import { Canvas } from '@react-three/fiber';
import { Leva } from 'leva';
import { activeGalaxyId, useNav } from './state/nav';
import { CameraRig } from './scene/CameraRig';
import { Starfield } from './scene/Starfield';
import { UniverseLevel } from './scene/UniverseLevel';
import { GalaxyLevel } from './scene/GalaxyLevel';
import { TransitionDirector } from './scene/TransitionDirector';
import { Effects } from './scene/Effects';
import { Hud } from './ui/Hud';
import { Legend } from './ui/Legend';
import { Encounter } from './ui/Encounter';
import { Settings } from './ui/Settings';
import { EditPanel } from './ui/EditPanel';
import { StagingPanel } from './ui/StagingPanel';
import { MotionControls } from './ui/MotionControls';
import { clearFocus } from './motion/magnify';

export default function App() {
  const galaxyId = useNav((s) => activeGalaxyId(s.nav));

  return (
    <div className="app">
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 18, 60], fov: 50, near: 0.1, far: 1200 }}
        onPointerMissed={() => {
          clearFocus('universe');
          clearFocus('galaxy');
        }}
      >
        <color attach="background" args={['#04050a']} />
        <Starfield />
        <UniverseLevel />
        {galaxyId && <GalaxyLevel galaxyId={galaxyId} />}
        <TransitionDirector />
        <CameraRig />
        <Effects />
      </Canvas>
      <Hud />
      <Legend />
      <Encounter />
      <Settings />
      <EditPanel />
      <StagingPanel />
      <MotionControls />
      <Leva collapsed titleBar={{ title: 'tuning' }} />
    </div>
  );
}
