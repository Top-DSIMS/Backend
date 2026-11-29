import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { diag, DiagConsoleLogger, DiagLogLevel } from '@opentelemetry/api';
import { Env } from '../utils/env';

let sdk: NodeSDK | null = null;

export async function startOtelIfEnabled(): Promise<void> {
  if (!Env.otelExporterOtlpEndpoint) return;

  diag.setLogger(new DiagConsoleLogger(), DiagLogLevel.ERROR);
  sdk = new NodeSDK({
    traceExporter: new OTLPTraceExporter({
      url: `${Env.otelExporterOtlpEndpoint}/v1/traces`,
    }),
    serviceName: Env.otelServiceName,
    instrumentations: [getNodeAutoInstrumentations()],
  });
  await sdk.start();
}

export async function shutdownOtel(): Promise<void> {
  if (sdk) {
    await sdk.shutdown();
  }
}
