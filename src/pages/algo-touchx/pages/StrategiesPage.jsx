import React, { useState, useEffect } from 'react';
import WorkspaceHeader from '../../../components/algo-touchx/components/strategies/WorkspaceHeader';
import ExplorerSidebar from '../../../components/algo-touchx/components/strategies/ExplorerSidebar';
import ConfiguratorForm from '../../../components/algo-touchx/components/strategies/ConfiguratorForm';
import ActiveStrategiesList from '../../../components/algo-touchx/components/strategies/ActiveStrategiesList';
import PerformanceModal from '../../../components/algo-touchx/components/strategies/PerformanceModal';
import { HIERARCHICAL_STRATEGIES } from '../../../components/algo-touchx/components/strategies/strategiesData';

export default function StrategiesPage() {
  const [strategies, setStrategies] = useState([]);

  // Track expanded folder state in the tree
  const [expandedFolders, setExpandedFolders] = useState({
    python_strategies: true,
    indicator_strategies: true,
    event_strategies: true
  });

  const [selectedItem, setSelectedItem] = useState(null);
  const [showDeployForm, setShowDeployForm] = useState(false);
  const [isCustomMode, setIsCustomMode] = useState(false);

  // Deploy Form inputs
  const [deployAsset, setDeployAsset] = useState('NIFTY 50');
  const [customParams, setCustomParams] = useState({});
  const [deploySuccess, setDeploySuccess] = useState(false);

  // Options-based configuration state variables
  const [executionBasis, setExecutionBasis] = useState('index');
  const [optionStrikeType, setOptionStrikeType] = useState('ATM');
  const [customStrikePrice, setCustomStrikePrice] = useState('');
  const [optionContractType, setOptionContractType] = useState('CE');
  const [premiumTargetType, setPremiumTargetType] = useState('points');

  // Custom Strategy state variables
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState('Python Strategies');
  const [customIndicator, setCustomIndicator] = useState('Custom Script');
  const [customTrigger, setCustomTrigger] = useState('Custom Event Breach');

  // Strategy Report Modal states
  const [reportStrategy, setReportStrategy] = useState(null);
  const [reportTab, setReportTab] = useState('summary'); // summary, detailed, comparison
  const [exportLoading, setExportLoading] = useState(null); // 'pdf' | 'excel' | null
  const [exportSuccessMsg, setExportSuccessMsg] = useState('');

  // Live P&L updates simulation
  useEffect(() => {
    if (strategies.length === 0) return;
    const interval = setInterval(() => {
      setStrategies(prev => prev.map(strat => {
        if (!strat.active) return strat;
        const change = (Math.random() - 0.48) * 5; // slight positive drift
        return {
          ...strat,
          pnl: Number((strat.pnl + change).toFixed(2))
        };
      }));
    }, 3000);

    return () => clearInterval(interval);
  }, [strategies.length]);

  const handleToggle = (id) => {
    setStrategies(prev => prev.map(strat =>
      strat.id === id ? { ...strat, active: !strat.active } : strat
    ));
  };

  const handleDelete = (id) => {
    if (confirm('Are you sure you want to stop and delete this strategy?')) {
      setStrategies(prev => prev.filter(strat => strat.id !== id));
      if (reportStrategy?.id === id) {
        setReportStrategy(null);
      }
    }
  };

  const toggleFolder = (folderId) => {
    setExpandedFolders(prev => ({
      ...prev,
      [folderId]: !prev[folderId]
    }));
  };

  const handleSelectItem = (item) => {
    setIsCustomMode(false);
    setSelectedItem(item);
    setDeployAsset(item.defaultAsset);
    setCustomParams({ ...item.defaultParams });
    setExecutionBasis('index');
    setOptionStrikeType('ATM');
    setCustomStrikePrice('');
    setOptionContractType('CE');
    setPremiumTargetType('points');
    setShowDeployForm(true);

    // Smooth scroll to form
    setTimeout(() => {
      document.getElementById('deploy-form-section')?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleSelectCustomBuilder = () => {
    setIsCustomMode(true);
    setSelectedItem({
      id: 'custom_builder',
      name: 'Create Strategy',
      fileName: 'Custom_Strategy.builder',
      description: 'Design and deploy a bespoke strategy from scratch with custom technical rules.'
    });
    setCustomName('');
    setCustomCategory('Python Strategies');
    setCustomIndicator('Custom Script');
    setCustomTrigger('Price Breach Event');
    setDeployAsset('NIFTY 50');
    setCustomParams({
      stopLoss: '1.5%',
      target: '3.0%',
      maxPositions: '3'
    });
    setExecutionBasis('index');
    setOptionStrikeType('ATM');
    setCustomStrikePrice('');
    setOptionContractType('CE');
    setPremiumTargetType('points');
    setShowDeployForm(true);

    // Smooth scroll to form
    setTimeout(() => {
      document.getElementById('deploy-form-section')?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleParamChange = (key, value) => {
    setCustomParams(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const handleDeploySubmit = (e) => {
    e.preventDefault();
    if (!selectedItem) return;

    const optionsParams = (deployAsset === 'NIFTY 50' || deployAsset === 'BANKNIFTY') && executionBasis === 'option' ? {
      executionBasis: 'Option Premium Price',
      optionStrike: optionStrikeType === 'custom' ? customStrikePrice : optionStrikeType,
      optionType: optionContractType,
      targetType: premiumTargetType
    } : {
      executionBasis: 'Index Spot Price'
    };

    const newStrategy = {
      id: Date.now(),
      name: isCustomMode ? (customName || 'Custom Strategy') : selectedItem.name,
      category: isCustomMode ? customCategory : (
        HIERARCHICAL_STRATEGIES.find(cat => cat.children.some(child => child.id === selectedItem.id))?.name || 'Strategies'
      ),
      asset: deployAsset,
      indicator: isCustomMode ? customIndicator : selectedItem.indicator,
      trigger: isCustomMode ? customTrigger : selectedItem.trigger,
      pnl: 0.00,
      active: true,
      params: { 
        ...customParams,
        ...optionsParams
      }
    };

    setStrategies(prev => [newStrategy, ...prev]);
    setDeploySuccess(true);
    setTimeout(() => {
      setDeploySuccess(false);
      setShowDeployForm(false);
      setSelectedItem(null);
      setIsCustomMode(false);
    }, 1500);
  };

  // Simulated export actions
  const triggerExport = (type, stratName) => {
    setExportLoading(type);
    setExportSuccessMsg('');
    setTimeout(() => {
      setExportLoading(null);
      setExportSuccessMsg(`Successfully generated and downloaded ${type.toUpperCase()} report for ${stratName}!`);
      setTimeout(() => setExportSuccessMsg(''), 4000);
    }, 1500);
  };

  const handleCancelForm = () => {
    setShowDeployForm(false);
    setSelectedItem(null);
    setIsCustomMode(false);
  };

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto', textAlign: 'left', position: 'relative' }}>
      {/* Glow Ambient */}
      <div className="glow-bg glow-primary" style={{ top: '10%' }}></div>
      <div className="glow-bg glow-secondary" style={{ bottom: '30%' }}></div>

      {/* Header */}
      <WorkspaceHeader />

      {/* SPLIT PANEL: EXPLORER AND EDITOR CONFIGURATION */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '24px', marginBottom: '40px', position: 'relative', zIndex: 2 }} className="workspace-grid">
        {/* LEFT COLUMN: INTERACTIVE FILE EXPLORER */}
        <ExplorerSidebar
          selectedItem={selectedItem}
          expandedFolders={expandedFolders}
          onToggleFolder={toggleFolder}
          onSelectItem={handleSelectItem}
          onSelectCustomBuilder={handleSelectCustomBuilder}
        />

        {/* RIGHT COLUMN: DYNAMIC CONFIGURATOR FORM */}
        <div id="deploy-form-section">
          <ConfiguratorForm
            selectedItem={selectedItem}
            showDeployForm={showDeployForm}
            isCustomMode={isCustomMode}
            deployAsset={deployAsset}
            setDeployAsset={setDeployAsset}
            executionBasis={executionBasis}
            setExecutionBasis={setExecutionBasis}
            optionStrikeType={optionStrikeType}
            setOptionStrikeType={setOptionStrikeType}
            customStrikePrice={customStrikePrice}
            setCustomStrikePrice={setCustomStrikePrice}
            optionContractType={optionContractType}
            setOptionContractType={setOptionContractType}
            premiumTargetType={premiumTargetType}
            setPremiumTargetType={setPremiumTargetType}
            customParams={customParams}
            handleParamChange={handleParamChange}
            deploySuccess={deploySuccess}
            handleDeploySubmit={handleDeploySubmit}
            onCancel={handleCancelForm}
            customName={customName}
            setCustomName={setCustomName}
            customCategory={customCategory}
            setCustomCategory={setCustomCategory}
            customIndicator={customIndicator}
            setCustomIndicator={setCustomIndicator}
            customTrigger={customTrigger}
            setCustomTrigger={setCustomTrigger}
          />
        </div>
      </div>

      {/* SECTION 3: ACTIVE STRATEGIES CONSOLE */}
      <ActiveStrategiesList
        strategies={strategies}
        onToggle={handleToggle}
        onDelete={handleDelete}
        onShowReport={setReportStrategy}
      />

      {/* PERFORMANCE REPORT OVERLAY MODAL */}
      <PerformanceModal
        reportStrategy={reportStrategy}
        onClose={() => setReportStrategy(null)}
        reportTab={reportTab}
        setReportTab={setReportTab}
        exportLoading={exportLoading}
        exportSuccessMsg={exportSuccessMsg}
        triggerExport={triggerExport}
        strategies={strategies}
      />

      <style>{`
        button {
          font-family: inherit;
          cursor: pointer;
        }

        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0.4; }
        }

        @keyframes pulse-scale {
          0%, 100% { opacity: 1; transform: scale(1); }
          50%       { opacity: 0.5; transform: scale(1.2); }
        }

        @media (min-width: 768px) {
          .workspace-grid {
            grid-template-columns: 1fr 1.3fr !important;
          }
        }
      `}</style>
    </div>
  );
}
