'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import {
  type FormeJuridique, type EntrepriseComplete, loadEntrepriseConfig,
  saveEntrepriseConfig, getConfigFiscaleForFormeJuridique, getDefaultEntreprise
} from '@/lib/entreprise-config';
import { Building2, ChevronRight, ChevronLeft, Check, Upload, FileText } from 'lucide-react';
import { Separator } from '@/components/ui/separator';

const WILAYAS = [
  'Adrar', 'Chlef', 'Laghouat', 'Oum El Bouaghi', 'Batna', 'Béjaïa', 'Biskra', 'Béchar',
  'Blida', 'Bouira', 'Tamanrasset', 'Tébessa', 'Tlemcen', 'Tiaret', 'Tizi Ouzou', 'Alger',
  'Djelfa', 'Jijel', 'Sétif', 'Saïda', 'Skikda', 'Sidi Bel Abbès', 'Annaba', 'Guelma',
  'Constantine', 'Médéa', 'Mostaganem', "M'Sila", 'Mascara', 'Ouargla', 'Oran',
  'El Bayadh', 'Illizi', 'Bordj Bou Arreridj', 'Boumerdès', 'El Tarf', 'Tindouf',
  'Tissemsilt', 'El Oued', 'Khenchela', 'Souk Ahras', 'Tipaza', 'Mila', 'Aïn Defla',
  'Naâma', 'Aïn Témouchent', 'Ghardaïa', 'Relizane',
];

const FORMES: FormeJuridique[] = ['SARL', 'SPA', 'EURL', 'SNC', 'Entreprise Individuelle', 'Auto-entrepreneur'];

interface SetupWizardProps {
  onComplete: () => void;
}

export function EntrepriseSetupWizard({ onComplete }: SetupWizardProps) {
  const { toast } = useToast();
  const [step, setStep] = useState(1);
  const [config, setConfig] = useState<EntrepriseComplete>(getDefaultEntreprise());
  const [logoFile, setLogoFile] = useState<string>('');

  const updateInfos = (field: string, value: any) => {
    setConfig(prev => ({
      ...prev,
      infosLegales: { ...prev.infosLegales, [field]: value },
    }));
  };

  const handleFormeChange = (forme: FormeJuridique) => {
    updateInfos('formeJuridique', forme);
    setConfig(prev => ({
      ...prev,
      configFiscale: getConfigFiscaleForFormeJuridique(forme, prev.infosLegales.activitePrincipale),
    }));
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const b64 = ev.target?.result as string;
      setLogoFile(b64);
      updateInfos('logoBase64', b64);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    try {
      saveEntrepriseConfig(config);
      toast({ title: 'Configuration terminée', description: 'Votre entreprise a été configurée avec succès.' });
      onComplete();
    } catch {
      toast({ title: 'Erreur', description: 'Impossible de sauvegarder la configuration.', variant: 'destructive' });
    }
  };

  const totalSteps = 3;
  const canNext = () => {
    if (step === 1) return config.infosLegales.raisonSociale && config.infosLegales.nif;
    if (step === 2) return config.infosLegales.adresseComplete && config.infosLegales.telephone;
    return true;
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-secondary/10 p-4">
      <Card className="w-full max-w-3xl shadow-xl border-primary/10">
        <CardHeader className="text-center pb-2">
          <div className="flex justify-center mb-3">
            <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center">
              <Building2 className="h-8 w-8 text-primary" />
            </div>
          </div>
          <CardTitle className="text-2xl font-bold">Configuration de l'entreprise</CardTitle>
          <CardDescription>Étape {step}/{totalSteps} — Configurez votre entreprise pour utiliser Forza Finance</CardDescription>
          <div className="flex justify-center gap-1 mt-3">
            {[1, 2, 3].map(s => (
              <div key={s} className={`h-1.5 w-12 rounded-full transition-colors ${s === step ? 'bg-primary' : s < step ? 'bg-primary/40' : 'bg-muted'}`} />
            ))}
          </div>
        </CardHeader>

        <CardContent className="space-y-5 pt-4">
          {step === 1 && (
            <>
              <h3 className="font-semibold text-lg flex items-center gap-2">
                <FileText className="h-5 w-5 text-primary" />
                Informations légales
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Raison sociale *</Label>
                  <Input value={config.infosLegales.raisonSociale} onChange={e => updateInfos('raisonSociale', e.target.value)} placeholder="Nom de l'entreprise" />
                </div>
                <div className="space-y-2">
                  <Label>Forme juridique</Label>
                  <Select value={config.infosLegales.formeJuridique} onValueChange={(v: FormeJuridique) => handleFormeChange(v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {FORMES.map(f => <SelectItem key={f} value={f}>{f}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>NIF (Numéro Identification Fiscale) *</Label>
                  <Input value={config.infosLegales.nif} onChange={e => updateInfos('nif', e.target.value)} placeholder="001234567890123" />
                </div>
                <div className="space-y-2">
                  <Label>NIS (Numéro Identification Statistique)</Label>
                  <Input value={config.infosLegales.nis} onChange={e => updateInfos('nis', e.target.value)} placeholder="001234567890123" />
                </div>
                <div className="space-y-2">
                  <Label>RC (Registre de Commerce)</Label>
                  <Input value={config.infosLegales.rc} onChange={e => updateInfos('rc', e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Numéro Article imposition</Label>
                  <Input value={config.infosLegales.numeroArticle} onChange={e => updateInfos('numeroArticle', e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Activité principale</Label>
                  <Input value={config.infosLegales.activitePrincipale} onChange={e => updateInfos('activitePrincipale', e.target.value)} placeholder="Ex: Services informatiques" />
                </div>
                <div className="space-y-2">
                  <Label>Capital social (DZD)</Label>
                  <Input type="number" value={config.infosLegales.capitalSocial} onChange={e => updateInfos('capitalSocial', Number(e.target.value))} />
                </div>
                <div className="space-y-2">
                  <Label>Nom du gérant</Label>
                  <Input value={config.infosLegales.gerant} onChange={e => updateInfos('gerant', e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Date de création</Label>
                  <Input type="date" value={config.infosLegales.dateCreation} onChange={e => updateInfos('dateCreation', e.target.value)} />
                </div>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <h3 className="font-semibold text-lg flex items-center gap-2">
                <Building2 className="h-5 w-5 text-primary" />
                Coordonnées & Adresse
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Wilaya</Label>
                  <Select value={config.infosLegales.wilaya} onValueChange={v => updateInfos('wilaya', v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent className="max-h-60">
                      {WILAYAS.map(w => <SelectItem key={w} value={w}>{w}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Commune</Label>
                  <Input value={config.infosLegales.commune} onChange={e => updateInfos('commune', e.target.value)} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Adresse complète *</Label>
                <Textarea value={config.infosLegales.adresseComplete} onChange={e => updateInfos('adresseComplete', e.target.value)} placeholder="Rue, lotissement, numéro..." />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Téléphone *</Label>
                  <Input value={config.infosLegales.telephone} onChange={e => updateInfos('telephone', e.target.value)} placeholder="+213 555 XX XX XX" />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input type="email" value={config.infosLegales.email} onChange={e => updateInfos('email', e.target.value)} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Logo de l'entreprise</Label>
                <div className="flex items-center gap-4">
                  <Button variant="outline" type="button" className="relative" onClick={() => document.getElementById('logo-upload')?.click()}>
                    <Upload className="h-4 w-4 mr-2" />
                    {logoFile ? 'Changer le logo' : 'Uploader un logo'}
                  </Button>
                  <input id="logo-upload" type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                  {logoFile && <img src={logoFile} alt="Logo" className="h-12 w-12 object-contain rounded border" />}
                </div>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <h3 className="font-semibold text-lg flex items-center gap-2">
                <Check className="h-5 w-5 text-primary" />
                Configuration fiscale automatique
              </h3>
              <p className="text-sm text-muted-foreground">
                Basée sur la forme juridique <strong>{config.infosLegales.formeJuridique}</strong>, la configuration fiscale suivante a été appliquée :
              </p>

              <Card className="bg-muted/30">
                <CardContent className="pt-4 space-y-3">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div><span className="text-muted-foreground">Régime fiscal :</span></div>
                    <div className="font-medium">{config.configFiscale.regime}</div>

                    {config.configFiscale.ibs && (
                      <>
                        <div><span className="text-muted-foreground">IBS :</span></div>
                        <div className="font-medium">{(config.configFiscale.ibs.taux * 100).toFixed(0)}% ({config.configFiscale.ibs.type})</div>
                      </>
                    )}

                    <div><span className="text-muted-foreground">TVA :</span></div>
                    <div className="font-medium">{(config.configFiscale.tva.taux * 100).toFixed(0)}% - {config.configFiscale.tva.regime}</div>

                    <div><span className="text-muted-foreground">TAP :</span></div>
                    <div className="font-medium">{(config.configFiscale.tap.taux * 100).toFixed(0)}%</div>

                    {config.configFiscale.irg && (
                      <>
                        <div><span className="text-muted-foreground">IRG :</span></div>
                        <div className="font-medium">{config.configFiscale.irg.type}{config.configFiscale.irg.taux ? ` (${(config.configFiscale.irg.taux * 100).toFixed(1)}%)` : ''}</div>
                      </>
                    )}

                    <div><span className="text-muted-foreground">G50 :</span></div>
                    <div className="font-medium">{config.configFiscale.g50.obligatoire ? 'Obligatoire' : 'Non requis'} ({config.configFiscale.g50.periodicite})</div>

                    <div><span className="text-muted-foreground">Bilan :</span></div>
                    <div className="font-medium">{config.configFiscale.bilan.type} ({config.configFiscale.bilan.periodicite})</div>
                  </div>

                  <Separator />

                  <div>
                    <span className="text-xs text-muted-foreground">Déclarations à effectuer :</span>
                    <ul className="list-disc list-inside text-sm mt-1">
                      {config.configFiscale.declarations.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  </div>
                </CardContent>
              </Card>

              <div className="rounded-lg bg-primary/5 p-4 text-sm">
                <p className="font-medium">Résumé de votre entreprise :</p>
                <p className="text-muted-foreground mt-1">
                  {config.infosLegales.raisonSociale} — {config.infosLegales.formeJuridique}<br />
                  NIF: {config.infosLegales.nif} | RC: {config.infosLegales.rc}<br />
                  {config.infosLegales.adresseComplete}, {config.infosLegales.wilaya}
                </p>
              </div>
            </>
          )}
        </CardContent>

        <CardFooter className="flex justify-between">
          <Button variant="outline" onClick={() => setStep(Math.max(1, step - 1))} disabled={step === 1}>
            <ChevronLeft className="h-4 w-4 mr-1" /> Précédent
          </Button>
          {step < totalSteps ? (
            <Button onClick={() => setStep(step + 1)} disabled={!canNext()}>
              Suivant <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          ) : (
            <Button onClick={handleSave}>
              <Check className="h-4 w-4 mr-1" /> Terminer la configuration
            </Button>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}
