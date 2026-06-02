import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { G50Declaration } from "@/components/fiscalite/g50-declaration";
import { TvaDeclaration } from "@/components/fiscalite/tva-declaration";
import { IrgDeclaration } from "@/components/fiscalite/irg-declaration";
import { DasDeclaration } from "@/components/fiscalite/das-declaration";
import { LivrePaie } from "@/components/fiscalite/livre-paie";
import { ConformiteFiscale } from "@/components/fiscalite/conformite-fiscale";
import { FileText, Percent, Banknote, FileArchive, BookText, ShieldCheck } from "lucide-react";

export default function FiscalitePage() {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold font-headline tracking-tight">Gestion Fiscale</h1>
        <p className="text-muted-foreground">Générez vos déclarations et suivez la conformité SCF/DGI.</p>
      </div>
      <Tabs defaultValue="g50" className="w-full">
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="g50"><FileText className="mr-2 h-4 w-4" />G50</TabsTrigger>
          <TabsTrigger value="tva"><Percent className="mr-2 h-4 w-4" />TVA</TabsTrigger>
          <TabsTrigger value="irg"><Banknote className="mr-2 h-4 w-4" />IRG</TabsTrigger>
          <TabsTrigger value="livrepaie"><BookText className="mr-2 h-4 w-4" />Livre Paie</TabsTrigger>
          <TabsTrigger value="das"><FileArchive className="mr-2 h-4 w-4" />DAS</TabsTrigger>
          <TabsTrigger value="conformite"><ShieldCheck className="mr-2 h-4 w-4" />Conformité</TabsTrigger>
        </TabsList>
        <TabsContent value="g50"><G50Declaration /></TabsContent>
        <TabsContent value="tva"><TvaDeclaration /></TabsContent>
        <TabsContent value="irg"><IrgDeclaration /></TabsContent>
        <TabsContent value="livrepaie"><LivrePaie /></TabsContent>
        <TabsContent value="das"><DasDeclaration /></TabsContent>
        <TabsContent value="conformite"><ConformiteFiscale /></TabsContent>
      </Tabs>
    </div>
  );
}
