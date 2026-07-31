import { useState } from "react";
import { cn } from "../../lib/utils";

export default function AuthSwitch({ leftLabel, rightLabel, leftContent, rightContent }) {
    const [activeTab, setActiveTab] = useState('left');
    
    return (
        <div className="w-full flex flex-col">
            {/* The switch */}
            <div className="relative flex w-full p-1 bg-gray-100 rounded-xl mb-6">
                <div 
                    className={cn(
                        "absolute top-1 bottom-1 w-[calc(50%-4px)] bg-white rounded-lg shadow-sm transition-all duration-300 ease-out",
                        activeTab === 'left' ? "left-1" : "left-[calc(50%+2px)]"
                    )}
                />
                <button 
                    type="button"
                    onClick={() => setActiveTab('left')}
                    className={cn(
                        "relative flex-1 py-2.5 text-sm font-bold transition-colors z-10",
                        activeTab === 'left' ? "text-violet-700" : "text-gray-500 hover:text-gray-700"
                    )}
                >
                    {leftLabel}
                </button>
                <button 
                    type="button"
                    onClick={() => setActiveTab('right')}
                    className={cn(
                        "relative flex-1 py-2.5 text-sm font-bold transition-colors z-10",
                        activeTab === 'right' ? "text-violet-700" : "text-gray-500 hover:text-gray-700"
                    )}
                >
                    {rightLabel}
                </button>
            </div>
            
            {/* The content */}
            <div className="w-full animate-in fade-in duration-300" key={activeTab}>
                {activeTab === 'left' ? leftContent : rightContent}
            </div>
        </div>
    );
}
