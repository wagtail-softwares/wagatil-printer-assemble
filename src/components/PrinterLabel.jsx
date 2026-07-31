import { forwardRef } from 'react';
import Barcode from 'react-barcode';

// Internal wrapper for selectable elements with Transform support
const EditableWrapper = ({ id, children, selectedId, onSelect, styleConfig = {}, className = '' }) => {
    // styleConfig contains { x, y, scale }
    const { x = 0, y = 0, scale = 1 } = styleConfig;

    // We apply transforms even if not selected, so the layout is persistent
    const transformStyle = {
        transform: `translate(${x}px, ${y}px) scale(${scale})`,
        transformOrigin: 'top left', // predictable origin for scaling
        display: 'inline-block', // needed for transforms to work well
        maxWidth: '100%' // prevent overflow issues
    };

    if (!onSelect) return <div style={transformStyle}>{children}</div>;

    const isSelected = selectedId === id;

    return (
        <div
            onClick={(e) => { e.stopPropagation(); onSelect(id); }}
            style={transformStyle}
            className={`relative cursor-pointer group transition-all duration-200 border border-transparent 
                ${isSelected ? 'ring-2 ring-violet-500 bg-violet-50/10 z-10' : 'hover:border-dashed hover:border-gray-400 hover:bg-gray-50/30'} 
                print:!border-none print:!ring-0 print:!bg-transparent ${className}`}
        >
            {children}
            {/* Hover Label for guidance */}
            <span className={`absolute -top-3 left-0 text-[8px] bg-violet-600 text-white px-1 rounded opacity-0 group-hover:opacity-100 transition-opacity print:hidden pointer-events-none whitespace-nowrap z-20 ${isSelected ? 'opacity-100' : ''}`}>
                Edit
            </span>
        </div>
    );
};

const PrinterLabel = forwardRef(({ data, config = {}, selectedId, onSelect }, ref) => {
    if (!data) return null;

    // Destructure config with defaults and Overrides
    const {
        width = 100,
        height = 75,
        customText = '',
        fontSizeScale = 1,
        barcodeHeight = 40,
        // Visibility Flags
        showHeader = true,
        showModel = true,
        showLogo = true,
        showSN = true,
        showPN = true,
        showDate = true,
        showMRP = true,
        showCompliance = true,
        // Text Overrides
        textOverrides = {},
        // Advanced Positioning
        elementStyles = {},
        customImages = []
    } = config;

    const {
        modelLabel = "Label Printer",
        logoText = "WAGTAIL",
        mrpPrice = "₹29600/-",
        addressText = "WAGTAIL TECHNOLOGIES INDIA PRIVATE LIMITED\nNo M-3B, Thiru-Vi-Ka Industrial Estate,\nGuindy, Chennai- 600032, Tamilnadu, India\nEmail : mail@wagtailgroups.com\nwww.wagtailgroups.com\nCustomer Care : +91 7200057275"
    } = textOverrides;


    const displayFooter = config.showFooter !== undefined ? config.showFooter : true;
    const dateObj = new Date(data.timestamp);
    const month = dateObj.toLocaleString('default', { month: 'short' });
    const year = dateObj.getFullYear();
    const formattedDate = `${month} - ${year}`;
    const modelName = data.printerModel ? data.printerModel.split(' ')[0] : 'CT310';
    const baseFontSize = 11 * fontSizeScale;

    return (
        <div ref={ref} style={{
            width: `${width}mm`,
            height: `${height}mm`,
            backgroundColor: 'white',
            color: 'black',
            fontFamily: 'Arial, sans-serif',
            boxSizing: 'border-box',
            padding: '2mm',
            position: 'relative',
            overflow: 'hidden',
            fontSize: `${baseFontSize}pt`
        }}>
            {/* Custom Images Layer (Absolute positioned) */}
            {customImages.map((img) => (
                <div
                    key={img.id}
                    style={{ position: 'absolute', top: 0, left: 0, zIndex: 5, pointerEvents: 'none' }} // Wrapper for absolute positioning
                >
                    {/* Inner Wrapper handles the translation/click */}
                    <div style={{ pointerEvents: 'auto' }}>
                        <EditableWrapper
                            id={img.id}
                            selectedId={selectedId}
                            onSelect={onSelect}
                            styleConfig={elementStyles[img.id]}
                        >
                            <img
                                src={img.src}
                                alt="Custom Asset"
                                style={{
                                    width: img.width ? `${img.width}px` : 'auto',
                                    height: img.height ? `${img.height}px` : 'auto',
                                    maxWidth: 'none'
                                }}
                            />
                        </EditableWrapper>
                    </div>
                </div>
            ))}

            <div style={{
                border: '3px solid black',
                height: '100%',
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                position: 'relative',
                boxSizing: 'border-box',
                zIndex: 10
            }}>
                {/* Header */}
                {showHeader && (
                    <EditableWrapper id="header" selectedId={selectedId} onSelect={onSelect} styleConfig={elementStyles['header']}>
                        <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderBottom: '3px solid black',
                            padding: '0 8px',
                            height: '13mm',
                            backgroundColor: '#f3f4f6'
                        }}>
                            <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                                {showModel && (
                                    <>
                                        <span className="font-nulshock" style={{ fontWeight: '900', fontSize: `${2.2 * fontSizeScale}em`, letterSpacing: '-1px', lineHeight: '1' }}>{modelName}</span>
                                        <span style={{ fontWeight: 'bold', fontSize: `${1 * fontSizeScale}em`, transform: 'translateY(-2px)' }}>{modelLabel}</span>
                                    </>
                                )}
                            </div>
                            {showLogo && (
                                <div className="font-nulshock" style={{ fontWeight: '900', fontSize: `${1.8 * fontSizeScale}em`, letterSpacing: '2px' }}>{logoText}</div>
                            )}
                        </div>
                    </EditableWrapper>
                )}

                {/* Body Content */}
                <div style={{ padding: '4px 8px', flex: 1, position: 'relative' }}>

                    {/* Top Section: S/N and Standards */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        {/* Left: S/N */}
                        {showSN && (
                            <EditableWrapper id="sn_section" selectedId={selectedId} onSelect={onSelect} styleConfig={elementStyles['sn_section']}>
                                <div style={{ display: 'flex', flexDirection: 'column' }}>
                                    <div style={{ display: 'flex', alignItems: 'flex-start' }}>
                                        <span style={{ fontWeight: 'bold', fontSize: `${1.1 * fontSizeScale}em`, marginRight: '6px', marginTop: '4px' }}>S/N :</span>
                                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                                            <div style={{ height: `${barcodeHeight * 0.8}px`, overflow: 'hidden' }}>
                                                <Barcode
                                                    value={data.printerSerial || 'UNKNOWN'}
                                                    width={1.6}
                                                    height={barcodeHeight}
                                                    fontSize={0}
                                                    margin={0}
                                                    displayValue={false}
                                                />
                                            </div>
                                            <span style={{ fontWeight: 'bold', fontSize: `${1 * fontSizeScale}em`, letterSpacing: '0.5px', marginTop: '2px', fontFamily: 'monospace' }}>
                                                {data.printerSerial || 'UNKNOWN'}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </EditableWrapper>
                        )}

                        {/* Right: BIS / IS Standards */}
                        <EditableWrapper id="standards" selectedId={selectedId} onSelect={onSelect} styleConfig={elementStyles['standards']}>
                            <div style={{ textAlign: 'right', marginTop: '-2px' }}>
                                <div style={{ fontSize: `${0.6 * fontSizeScale}em`, fontWeight: 'bold', lineHeight: '1.2' }}>
                                    IS 13252 (PART 1) : 2010 / <br /> IEC 60950-1 : 2005
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', marginTop: '4px', marginLeft: 'auto', width: 'fit-content' }}>
                                    <div style={{ border: '2px solid black', borderRadius: '8px', width: '46px', height: '34px', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
                                        <span style={{ fontSize: '24px', fontWeight: 'bold', transform: 'rotate(90deg)', fontFamily: 'serif' }}>8</span>
                                    </div>
                                    <div style={{ fontSize: '6pt', fontWeight: 'bold', marginTop: '1px' }}>R-41132486</div>
                                </div>
                            </div>
                        </EditableWrapper>
                    </div>

                    {/* P/N Section */}
                    {showPN && (
                        <EditableWrapper id="pn_section" selectedId={selectedId} onSelect={onSelect} styleConfig={elementStyles['pn_section']}>
                            <div style={{ display: 'flex', alignItems: 'flex-start', marginTop: '4px' }}>
                                <span style={{ fontWeight: 'bold', fontSize: `${1.1 * fontSizeScale}em`, marginRight: '6px', marginTop: '4px' }}>P/N :</span>
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                                    <div style={{ height: `${barcodeHeight * 0.8}px`, overflow: 'hidden' }}>
                                        <Barcode
                                            value={data.partNo || 'UNKNOWN'}
                                            width={1.6}
                                            height={barcodeHeight}
                                            fontSize={0}
                                            margin={0}
                                            displayValue={false}
                                        />
                                    </div>
                                    <span style={{ fontWeight: 'bold', fontSize: `${1.1 * fontSizeScale}em`, marginTop: '2px' }}>
                                        {data.partNo || 'UNKNOWN'}
                                    </span>
                                </div>
                            </div>
                        </EditableWrapper>
                    )}

                    {/* Manufacturing Date & Custom Text */}
                    <div style={{ marginTop: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                        {showDate && (
                            <EditableWrapper id="date_section" selectedId={selectedId} onSelect={onSelect} styleConfig={elementStyles['date_section']}>
                                <div style={{ fontSize: `${1 * fontSizeScale}em`, fontWeight: 'bold' }}>
                                    Month & Year of Mfg. : {formattedDate}
                                </div>
                            </EditableWrapper>
                        )}
                        {customText && (
                            <EditableWrapper id="custom_text" selectedId={selectedId} onSelect={onSelect} styleConfig={elementStyles['custom_text']}>
                                <div style={{ fontSize: `${0.8 * fontSizeScale}em`, fontWeight: 'bold', backgroundColor: 'black', color: 'white', padding: '1px 4px', borderRadius: '2px' }}>
                                    {customText}
                                </div>
                            </EditableWrapper>
                        )}
                    </div>

                    {/* MRP & Qty */}
                    {showMRP && (
                        <EditableWrapper id="mrp_section" selectedId={selectedId} onSelect={onSelect} styleConfig={elementStyles['mrp_section']}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: `${1 * fontSizeScale}em`, fontWeight: 'bold', marginTop: '6px' }}>
                                <div>
                                    MRP : <span style={{ fontSize: '1.2em' }}>{mrpPrice}</span> <span style={{ fontSize: '0.8em', fontWeight: 'normal' }}>(Incl. of all Taxes)</span>
                                </div>
                                <div style={{ fontSize: '1.1em' }}>Qty : 1 Unit</div>
                            </div>
                        </EditableWrapper>
                    )}

                    {/* Footer: Manufactured By */}
                    {displayFooter && (
                        <EditableWrapper id="foofter_address" selectedId={selectedId} onSelect={onSelect} styleConfig={elementStyles['foofter_address']}>
                            <div style={{ marginTop: '8px', paddingTop: '4px', borderTop: '0px solid black', position: 'relative' }}>
                                <div style={{ fontSize: `${1 * fontSizeScale}em`, fontWeight: 'bold', textDecoration: 'underline', marginBottom: '2px' }}>Manufactured & Marketed By :</div>
                                <div style={{ fontSize: `${0.75 * fontSizeScale}em`, fontWeight: 'bold', lineHeight: '1.25', width: '70%', whiteSpace: 'pre-line' }}>
                                    {addressText}
                                </div>

                                {/* Compliance Icons */}
                                {showCompliance && (
                                    <div style={{ position: 'absolute', bottom: '0', right: '0', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}>
                                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                            <span style={{ fontSize: '18px', fontWeight: 'bold', fontFamily: 'sans-serif' }}>CE</span>
                                            <div style={{ fontSize: '10px', fontWeight: 'bold', border: '2px solid black', borderRadius: '50%', width: '24px', height: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>FC</div>
                                        </div>
                                        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginTop: '2px' }}>
                                            <div style={{ textAlign: 'center', lineHeight: '1' }}>
                                                <span style={{ fontSize: '16px', fontWeight: 'bold' }}>✓</span>
                                                <div style={{ fontSize: '5px', fontWeight: 'bold' }}>RoHS</div>
                                            </div>
                                            <span style={{ fontSize: '20px' }}>🗑️</span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </EditableWrapper>
                    )}

                </div>
            </div>
        </div>
    );
});

PrinterLabel.displayName = "PrinterLabel";

export default PrinterLabel;
