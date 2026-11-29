import { Config } from '@remotion/cli/config';

Config.setEntryPoint('src/index.jsx');
// three.js precisa de WebGL no Chrome sem janela
Config.setChromiumOpenGlRenderer('angle');
// Usa o Edge que já vem no Windows (sem baixar outro navegador). Apague a linha para o Remotion baixar o dele.
Config.setBrowserExecutable('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe');
