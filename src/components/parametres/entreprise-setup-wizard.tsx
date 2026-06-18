'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import {
  type FormeJuridique, type EntrepriseComplete, saveEntrepriseConfig,
  getConfigFiscaleForFormeJuridique, getDefaultEntreprise
} from '@/lib/entreprise-config';
import { localDatabase } from '@/lib/database';
import { Building2, ChevronRight, ChevronLeft, Check, Upload, UserPlus, CalendarDays, Percent } from 'lucide-react';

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

const SECTEURS = [
  'Services informatiques', 'Commerce', 'Industrie', 'BTP', 'Transport',
  'Santé', 'Agriculture', 'Hôtellerie', 'Immobilier', 'Éducation',
  'Finance', 'Énergie', 'Télécoms', 'Autres',
];

interface SetupWizardProps {
  onComplete: () => void;
}

export function EntrepriseSetupWizard({ onComplete }: SetupWizardProps) {
  const { toast } = useToast();
  const [step, setStep] = useState(1);
  const [config, setConfig] = useState<EntrepriseComplete>(getDefaultEntreprise());
  const [logoFile, setLogoFile] = useState<string>('');
  const [fiscalYear, setFiscalYear] = useState(new Date().getFullYear().toString());
  const [tvaEnabled, setTvaEnabled] = useState(true);
  const [tvaRate, setTvaRate] = useState('19');
  const [addEmployee, setAddEmployee] = useState(false);
  const [empFirstName, setEmpFirstName] = useState('');
  const [empLastName, setEmpLastName] = useState('');
  const [empEmail, setEmpEmail] = useState('');
  const [empPosition, setEmpPosition] = useState('');
  const [empSalary, setEmpSalary] = useState('50000');

  const totalSteps = 5;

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

      if (addEmployee && empFirstName && empLastName) {
        localDatabase.insert('employees', {
          id: `onboard-emp-${Date.now()}`,
          employee_number: `EMP${String(localDatabase.getTable('employees').length + 1).padStart(3, '0')}`,
          first_name: empFirstName,
          last_name: empLastName,
          email: empEmail || `${empFirstName.toLowerCase()}.${empLastName.toLowerCase()}@${config.infosLegales.raisonSociale.toLowerCase().replace(/\s/g, '')}.dz`,
          position: empPosition || 'Employé',
          department: config.infosLegales.activitePrincipale || 'Général',
          salary: Number(empSalary) || 50000,
          status: 'active',
          hire_date: new Date().toISOString(),
          company_id: 'default-company',
          nss: '',
          marital_status: 'single',
          children_count: 0,
          salary_type: 'monthly',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
      }

      localStorage.setItem('forsa_onboarding_done', 'true');
      toast({ title: 'Configuration terminée', description: 'Bienvenue sur Forsa Finance !' });
      onComplete();
    } catch {
      toast({ title: 'Erreur', description: 'Impossible de sauvegarder la configuration.', variant: 'destructive' });
    }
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
          <CardTitle className="text-2xl font-bold">Bienvenue sur Forsa Finance</CardTitle>
          <CardDescription>Étape {step}/{totalSteps} — Configuration de votre entreprise</CardDescription>
          <div className="flex justify-center gap-1 mt-3">
            {[1, 2, 3, 4, 5].map(s => (
              <div key={s} className={`h-1.5 w-10 rounded-full transition-colors ${s === step ? 'bg-primary' : s < step ? 'bg-primary/40' : 'bg-muted'}`} />
            ))}
          </div>
        </CardHeader>

        <CardContent className="space-y-5 pt-4">
          {step === 1 && (
            <>
              <h3 className="font-semibold text-lg flex items-center gap-2">
                <Building2 className="h-5 w-5 text-primary" />
                Informations de l'entreprise
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2 md:col-span-2">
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
                  <Label>Secteur d'activité</Label>
                  <Select value={config.infosLegales.activitePrincipale} onValueChange={v => updateInfos('activitePrincipale', v)}>
                    <SelectTrigger><SelectValue placeholder="Sélectionner" /></SelectTrigger>
                    <SelectContent>
                      {SECTEURS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>NIF *</Label>
                  <Input value={config.infosLegales.nif} onChange={e => updateInfos('nif', e.target.value)} placeholder="001234567890123" />
                </div>
                <div className="space-y-2">
                  <Label>NIS</Label>
                  <Input value={config.infosLegales.nis} onChange={e => updateInfos('nis', e.target.value)} placeholder="001234567890123" />
                </div>
                <div className="space-y-2">
                  <Label>RC</Label>
                  <Input value={config.infosLegales.rc} onChange={e => updateInfos('rc', e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Numéro Article</Label>
                  <Input value={config.infosLegales.numeroArticle} onChange={e => updateInfos('numeroArticle', e.target.value)} />
                </div>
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
                <Label>Adresse complète</Label>
                <Textarea value={config.infosLegales.adresseComplete} onChange={e => updateInfos('adresseComplete', e.target.value)} placeholder="Rue, lotissement, numéro..." />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Téléphone</Label>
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

          {step === 2 && (
            <>
              <h3 className="font-semibold text-lg flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-primary" />
                Premier exercice comptable
              </h3>
              <p className="text-sm text-muted-foreground">
                Définissez l'exercice comptable de démarrage. La devise par défaut est le Dinar Algérien (DZD).
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Année de l'exercice</Label>
                  <Input type="number" value={fiscalYear} onChange={e => setFiscalYear(e.target.value)} min={2020} max={2050} />
                </div>
                <div className="space-y-2">
                  <Label>Devise fonctionnelle</Label>
                  <Input value="DZD - Dinar Algérien" disabled className="bg-muted/50" />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Date début exercice</Label>
                  <Input type="date" value={`${fiscalYear}-01-01`} disabled className="bg-muted/50" />
                </div>
                <div className="space-y-2">
                  <Label>Date fin exercice</Label>
                  <Input type="date" value={`${fiscalYear}-12-31`} disabled className="bg-muted/50" />
                </div>
              </div>
              <div className="rounded-lg bg-muted/30 p-4 text-sm space-y-1">
                <p className="font-medium">Capital social :</p>
                <p className="text-muted-foreground">
                  {Number(config.infosLegales.capitalSocial || 100000).toLocaleString()} DZD
                </p>
                <p className="font-medium mt-2">Gérant :</p>
                <p className="text-muted-foreground">{config.infosLegales.gerant || 'Non renseigné'}</p>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <h3 className="font-semibold text-lg flex items-center gap-2">
                <Percent className="h-5 w-5 text-primary" />
                Paramètres TVA
              </h3>
              <p className="text-sm text-muted-foreground">
                Configurez les paramètres de TVA pour votre entreprise.
              </p>
              <div className="flex items-center justify-between rounded-lg border p-4">
                <div>
                  <Label className="text-base">Assujetti à la TVA</Label>
                  <p className="text-sm text-muted-foreground">L'entreprise est soumise à la TVA</p>
                </div>
                <Switch checked={tvaEnabled} onCheckedChange={setTvaEnabled} />
              </div>
              {tvaEnabled && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Taux de TVA par défaut</Label>
                    <Select value={tvaRate} onValueChange={setTvaRate}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="19">19% (Taux standard)</SelectItem>
                        <SelectItem value="9">9% (Taux réduit)</SelectItem>
                        <SelectItem value="0">0% (Exonéré)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Régime de TVA</Label>
                    <Select defaultValue="mensuel">
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="mensuel">Mensuel</SelectItem>
                        <SelectItem value="trimestriel">Trimestriel</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
              <div className="rounded-lg bg-muted/30 p-4 text-sm">
                <p className="font-medium">Rappel :</p>
                <ul className="list-disc list-inside text-muted-foreground space-y-1 mt-1">
                  <li>Taux standard algérien : 19%</li>
                  <li>Taux réduit : 9% (produits alimentaires, transport, etc.)</li>
                  <li>Taux particulier : 0% (exportations, exonérés)</li>
                </ul>
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <h3 className="font-semibold text-lg flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-primary" />
                Premier employé
              </h3>
              <p className="text-sm text-muted-foreground">
                Vous pouvez ajouter un premier employé maintenant, ou passer cette étape.
              </p>
              <div className="flex items-center justify-between rounded-lg border p-4">
                <div>
                  <Label className="text-base">Ajouter un employé</Label>
                  <p className="text-sm text-muted-foreground">Créer une fiche employé pour commencer</p>
                </div>
                <Switch checked={addEmployee} onCheckedChange={setAddEmployee} />
              </div>
              {addEmployee && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Prénom *</Label>
                    <Input value={empFirstName} onChange={e => setEmpFirstName(e.target.value)} placeholder="Prénom" />
                  </div>
                  <div className="space-y-2">
                    <Label>Nom *</Label>
                    <Input value={empLastName} onChange={e => setEmpLastName(e.target.value)} placeholder="Nom" />
                  </div>
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input type="email" value={empEmail} onChange={e => setEmpEmail(e.target.value)} placeholder="email@entreprise.dz" />
                  </div>
                  <div className="space-y-2">
                    <Label>Poste</Label>
                    <Input value={empPosition} onChange={e => setEmpPosition(e.target.value)} placeholder="Ex: Développeur" />
                  </div>
                  <div className="space-y-2">
                    <Label>Salaire mensuel (DZD)</Label>
                    <Input type="number" value={empSalary} onChange={e => setEmpSalary(e.target.value)} />
                  </div>
                </div>
              )}
            </>
          )}

          {step === 5 && (
            <>
              <h3 className="font-semibold text-lg flex items-center gap-2">
                <Check className="h-5 w-5 text-primary" />
                Résumé de configuration
              </h3>
              <Card className="bg-muted/30">
                <CardContent className="pt-4 space-y-3">
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <span className="text-muted-foreground">Entreprise :</span>
                    <span className="font-medium">{config.infosLegales.raisonSociale || 'Non renseigné'}</span>
                    <span className="text-muted-foreground">Forme juridique :</span>
                    <span className="font-medium">{config.infosLegales.formeJuridique}</span>
                    <span className="text-muted-foreground">Secteur :</span>
                    <span className="font-medium">{config.infosLegales.activitePrincipale || 'Non renseigné'}</span>
                    <span className="text-muted-foreground">NIF :</span>
                    <span className="font-medium">{config.infosLegales.nif || 'Non renseigné'}</span>
                    <span className="text-muted-foreground">RC :</span>
                    <span className="font-medium">{config.infosLegales.rc || 'Non renseigné'}</span>
                    <span className="text-muted-foreground">Wilaya :</span>
                    <span className="font-medium">{config.infosLegales.wilaya}</span>
                    <span className="text-muted-foreground">Exercice fiscal :</span>
                    <span className="font-medium">{fiscalYear}</span>
                    <span className="text-muted-foreground">TVA :</span>
                    <span className="font-medium">{tvaEnabled ? `${tvaRate}%` : 'Non assujetti'}</span>
                    {addEmployee && (
                      <>
                        <span className="text-muted-foreground">Employé :</span>
                        <span className="font-medium">{empFirstName} {empLastName}</span>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
              <div className="rounded-lg bg-primary/5 p-4 text-center">
                <p className="text-sm font-medium">Vous êtes prêt à démarrer !</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Cliquez sur "Démarrer Forsa Finance" pour commencer à utiliser l'ERP.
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
            <Button onClick={() => setStep(step + 1)}>
              Suivant <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          ) : (
            <Button onClick={handleSave} size="lg">
              <Check className="h-4 w-4 mr-1" /> Démarrer Forsa Finance
            </Button>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}
