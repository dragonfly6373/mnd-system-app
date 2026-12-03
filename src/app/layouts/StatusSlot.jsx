import { ServiceStatusChip } from '@features/system';

/** Footer: the product line and the service status chip (SYS-017; liveness only, see the chip). */
export function StatusSlot() {
  return (
    <>
      <span>MND System platform operations</span>
      <ServiceStatusChip />
    </>
  );
}
