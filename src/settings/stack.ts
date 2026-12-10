// feat-stack: the stack state on this device (STK-02..STK-05). Written only by the stack runner.
import { readSetting, writeSetting } from "./store";
import type { StackState } from "@/stack/rules";

const KEY = "stack";
export const readStack = () => readSetting<StackState>(KEY);
export const writeStack = (s: StackState) => writeSetting(KEY, s);

/** STK-03: the target picked at setup, kept until the runner first starts the stack. */
const SETUP_TARGET_KEY = "stack-setup-target";
export const readSetupTarget = () => readSetting<number>(SETUP_TARGET_KEY);
export const writeSetupTarget = (eurCents: number) => writeSetting(SETUP_TARGET_KEY, eurCents);
