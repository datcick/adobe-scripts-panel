#include "underscore.js";
#include "json2.js";

var SCRIPTS_FOLDER_PATH = '';
var folderObjects = {};
var listData = '';

var appName = '';
var appStrings = {
  'ILST' : 'illustrator',
  'PHXS' : 'photoshop',
  'PHSP' : 'photoshop',
  'AEFT' : 'aftereffects'
}

function isBlank(str) {
  return str == null || str == '';
}

function getAppFolder() {
  try {
    if (app.path instanceof File) {
      return app.path.parent;
    }
    return Folder(app.path);
  } catch (e) {
    return null;
  }
}

function getConfiguredScriptsFolder() {
  if (!isBlank(SCRIPTS_FOLDER_PATH)) {
    var selectedFolder = Folder(SCRIPTS_FOLDER_PATH);
    if (selectedFolder.exists) {
      return selectedFolder;
    }
  }
  return null;
}

function findFolderNamed(rootFolder, folderName, depth) {
  if (!rootFolder || !rootFolder.exists || depth < 0) {
    return null;
  }

  if (decodeURI(rootFolder.name).toLowerCase() == folderName.toLowerCase()) {
    return rootFolder;
  }

  var folders = rootFolder.getFiles(function(f) {
    return f instanceof Folder;
  });

  for (var i = 0; i < folders.length; i++) {
    if (decodeURI(folders[i].name).toLowerCase() == folderName.toLowerCase()) {
      return folders[i];
    }
  }

  for (var j = 0; j < folders.length; j++) {
    var foundFolder = findFolderNamed(folders[j], folderName, depth - 1);
    if (foundFolder) {
      return foundFolder;
    }
  }

  return null;
}

function getDefaultScriptsFolder() {
  var appFolder = getAppFolder();
  if (!appFolder || !appFolder.exists) {
    return null;
  }

  var candidates = [
    Folder(appFolder.fsName + '/Scripts'),
    Folder(appFolder.fsName + '/Presets/Scripts')
  ];

  if (appFolder.parent) {
    candidates.push(Folder(appFolder.parent.fsName + '/Scripts'));
    candidates.push(Folder(appFolder.parent.fsName + '/Presets/Scripts'));
  }

  for (var i = 0; i < candidates.length; i++) {
    if (candidates[i].exists) {
      return candidates[i];
    }
  }

  var presetsFolder = Folder(appFolder.fsName + '/Presets');
  if (!presetsFolder.exists && appFolder.parent) {
    presetsFolder = Folder(appFolder.parent.fsName + '/Presets');
  }

  return findFolderNamed(presetsFolder, 'Scripts', 3);
}

function getScriptsFolder() {
  return getConfiguredScriptsFolder() || getDefaultScriptsFolder();
}

// load xLib
try {
  var xLib = new ExternalObject("lib:\PlugPlugExternalObject");
} catch (e) {
  alert(e);
}

function dispatchCEPEvent(_type, _data) {
  if (xLib) {
    var eventObj = new CSXSEvent();
    eventObj.type = _type;
    eventObj.data = _data;
    eventObj.dispatch();
  }
}

// List Folder Scripts
$.listFolderScripts = function() {
  listData = listFolderScripts();
  dispatchCEPEvent("List Folder Scripts", listData);
  return "complete";
}

function listFolderScripts(){
  var ob = {type: 'listFolderScripts'};
  folderObjects = {};

  var scriptFolder = getScriptsFolder();
  if(scriptFolder && scriptFolder.exists){
    SCRIPTS_FOLDER_PATH = scriptFolder.absoluteURI;
    addScriptFiles(scriptFolder);
  }

  ob.folderPath = SCRIPTS_FOLDER_PATH;
  ob.folderObjects = folderObjects;
  ob = JSON.stringify(ob);
  return ob;
}

function addScriptFiles(scriptFolder, parent){
  var parent = parent || folderObjects;

  // top level
  if(parent[scriptFolder.name] == undefined){
    parent[scriptFolder.name] = {
      'files': [],
      'folders': {}
    }
  }
  var currentFolder = parent[scriptFolder.name];
  // only get subfolders and js(x) files
  var tempFolderFiles = scriptFolder.getFiles(function(f){
    return f instanceof Folder || (f instanceof File && f.name.match(/(\.js$|\.jsx$)/i));
  });
  _.each(tempFolderFiles, function(tempItem){
    if(tempItem instanceof File == true){
      var n = decodeURI(tempItem.name);
      currentFolder.files.push(n);
    }else {
       var childFolder = Folder(tempItem);
       addScriptFiles(childFolder, currentFolder.folders);
    }
   });
}

$.runScriptFromFile = function(options) {
  runScriptFromFile(SCRIPTS_FOLDER_PATH+'/'+options);
  dispatchCEPEvent("List Folder Scripts", 'runScriptFromFile');
  return "complete";
}

function runScriptFromFile(file){
  var sf = file;

  if(!(file instanceof File)){
    sf = File(file);
  }
  if(!sf.exists){
    alert("Sorry, it appears that this script file cannot be located at '"+decodeURI(sf.toString())+"'");
    return;
  }
  sf.open('r');
  var findString = "#target " + appStrings[appName];
  var scriptString = sf.read().replace(findString,'');
  sf.close();

  // Thanks to: https://forums.adobe.com/thread/287506?tstart=0
  var pathToScript = "var ScriptPanel_MyLocation = '"+sf.fsName+"';";
  var script = "var scp ='" + bridgeTalkEncode(pathToScript+"\r"+scriptString) + "'";

  script += ";\nvar scpDecoded = decodeURI( scp );\n";
  script += "eval( scpDecoded );";

  var bt = new BridgeTalk();
  bt.target = appStrings[appName];
  bt.body = script;
  bt.onError = function(errObj){
    alert(errObj.body);
  }
  bt.send();
}

// Set App Name
$.setAppName = function(str) {
  appName = str;
  return "complete";
}

// Select / Set Folder Path
$.selectFolderPath = function() {
  var ob = {type: 'selectFolderPath'};
  var dest = Folder.selectDialog("Select Script Folder");
  if(dest){
    SCRIPTS_FOLDER_PATH = dest.absoluteURI;
    // ob.folderPath = dest.absoluteURI;
    folderObjects = {};
    listData = listFolderScripts();
    dispatchCEPEvent("List Folder Scripts", listData);
  }
  dispatchCEPEvent("List Folder Scripts", JSON.stringify(ob));
  return "complete";
}

$.setFolderPath = function(options) {
  SCRIPTS_FOLDER_PATH = options;
  // dispatchCEPEvent("List Folder Scripts", 'setFolderPath');
  folderObjects = {};
  listData = listFolderScripts();

  dispatchCEPEvent("List Folder Scripts", listData);
  return "complete";
}


// Live Input
$.runScriptFromInput = function(options) {
  runScriptFromInput(options);
  dispatchCEPEvent("List Folder Scripts", 'runScriptFromInput');
  return "complete";
}

function runScriptFromInput(str){
  var script = bridgeTalkEncode(str);
  var scriptDecoded = decodeURI(script);
  eval(scriptDecoded);
}

function bridgeTalkEncode( txt ) {
  txt = encodeURIComponent( txt );
  txt = txt.replace( /\r/, "%0d" );
  txt = txt.replace( /\n/, "%0a" );
  txt = txt.replace( /\\/, "%5c" );
  txt = txt.replace(/'/g, "%27");
  return txt.replace(/"/g, "%22");
}

