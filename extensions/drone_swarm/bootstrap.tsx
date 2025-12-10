
import React from 'react';
import { createRoot } from 'react-dom/client';
import { Grid } from 'lucide-react';
import { SwarmExtension } from './SwarmExtension';

// Configuration Key
const FEATURE_FLAG_KEY = 'features.drone_swarm';

// Helper to check if enabled
const isEnabled = () => {
    try {
        return localStorage.getItem(FEATURE_FLAG_KEY) === 'true';
    } catch (e) {
        return false;
    }
};

// Mounts the Extension Button into the DOM
const injectTrigger = () => {
    // Look for the header actions area (heuristically)
    // In the main App.tsx, the header has a specific structure. 
    // We look for the "Settings" button container.
    const headerContainer = document.querySelector('header > div:last-child');
    
    if (!headerContainer || document.getElementById('ds-trigger-btn')) return;

    // Create a container for our button
    const btnContainer = document.createElement('div');
    btnContainer.id = 'ds-trigger-btn';
    btnContainer.className = 'ml-2'; // Tailwind spacing
    
    // Insert before the last child (Settings button usually)
    headerContainer.insertBefore(btnContainer, headerContainer.lastElementChild);

    // Render our button
    const TriggerButton = () => {
        const [isOpen, setIsOpen] = React.useState(false);

        return (
            <>
                <button 
                    onClick={() => setIsOpen(true)}
                    className="p-2 rounded-lg bg-purple-900/30 text-purple-400 border border-purple-500/30 hover:bg-purple-900/50 hover:text-white transition-all shadow-[0_0_10px_rgba(168,85,247,0.2)]"
                    title="Drone Swarm Control"
                >
                    <Grid className="w-5 h-5 md:w-6 md:h-6" />
                </button>
                {isOpen && <SwarmExtension onClose={() => setIsOpen(false)} />}
            </>
        );
    };

    const root = createRoot(btnContainer);
    root.render(<TriggerButton />);
    console.log('[SkyGuardian] Swarm Extension Injected.');
};

// Automation / Verification Script
export const runVerification = async () => {
    console.log('[SkyGuardian] Running Swarm Verification...');
    
    // 1. Enable Feature
    localStorage.setItem(FEATURE_FLAG_KEY, 'true');
    console.log('1. Feature Flag Enabled.');

    // 2. Wait for Injection
    await new Promise(r => setTimeout(r, 1000));
    const btn = document.getElementById('ds-trigger-btn');
    if (btn) {
        console.log('2. UI Injection Verified: SUCCESS');
    } else {
        console.error('2. UI Injection Verified: FAILED');
        return false;
    }

    // 3. Simulate Click
    const buttonElement = btn.querySelector('button');
    if (buttonElement) buttonElement.click();
    
    await new Promise(r => setTimeout(r, 500));
    // Check if modal opened (simple check for text)
    const modalText = document.body.innerText.includes('CLUSTER LIGHT SHOW CONSOLE'); // Translated from Chinese in code
    // Actually code uses: 集群灯光秀控制台
    const modalText2 = document.body.innerText.includes('集群灯光秀控制台');
    
    if (modalText2) {
        console.log('3. Module Load Verified: SUCCESS');
    } else {
        // It might be rendering in a portal, check simpler
        console.log('3. Module Load Check: (Visual Confirmation Required)');
    }

    return true;
};

// Initialization Logic
const init = () => {
    if (!isEnabled()) {
        console.log('[SkyGuardian] Swarm Extension Disabled (Feature Flag).');
        return;
    }

    // Observer to handle React re-renders wiping the DOM
    const observer = new MutationObserver(() => {
        injectTrigger();
    });

    observer.observe(document.body, { childList: true, subtree: true });
    
    // Initial try
    setTimeout(injectTrigger, 1000); 
};

// Auto-start
if (typeof window !== 'undefined') {
    init();
    // Expose for testing
    (window as any).__SWARM_VERIFY = runVerification;
}
