var csInterface = new CSInterface();
var hostEnv = csInterface.getHostEnvironment();
var appName = hostEnv.appName;

var refURLs = {
  'ILST' : 'http://yearbook.github.io/esdocs/#/Illustrator/Application',
  'PHXS' : 'http://yearbook.github.io/esdocs/#/Photoshop/Application',
  'PHSP' : 'http://yearbook.github.io/esdocs/#/Photoshop/Application',
  'AEFT' : 'http://www.adobe.com/devnet/aftereffects.html'
}

var refURL = refURLs[appName];

function setBootStatus(message, isError) {
  var status = document.getElementById('boot-status');
  if(status){
    status.className = isError ? 'boot-status boot-error' : 'boot-status';
    status.innerHTML = message || '';
  }
}

// Reloads extension panel
var menuXML = '<Menu> \
  <MenuItem Id="reloadPanel" Label="Reload Panel" Enabled="true" Checked="false"/> \
  <MenuItem Id="debugPanel" Label="Debug" Enabled="true" Checkable="true" Checked="false"/> \
  <MenuItem Label="---" /> \
  <MenuItem Id="reference" Label="Script Reference" Enabled="true" Checked="false"/> \
</Menu>';

csInterface.setPanelFlyoutMenu(menuXML, flyoutMenuCallback);
csInterface.addEventListener("com.adobe.csxs.events.flyoutMenuClicked", flyoutMenuCallback);
csInterface.setContextMenu(menuXML, flyoutMenuCallback);
csInterface.addEventListener("com.adobe.csxs.events.contextMenuClicked", flyoutMenuCallback);
var debugPanel = false;
function flyoutMenuCallback(event){
  var menuId = event.type && event.data ? event.data.menuId : event;

  if(menuId == 'reloadPanel'){
    location.reload();
  }else if(menuId == 'debugPanel'){
    toggleDebug();
  }else if(menuId == 'reference'){
    window.cep.util.openURLInDefaultBrowser(refURL);
  }

}

function toggleDebug(){
  debugPanel = !debugPanel;
  // context menu and flyout menu become out of sync, seems like a bug;
  csInterface.updateContextMenuItem("Debug", true, debugPanel);
  csInterface.updatePanelMenuItem("Debug", true, debugPanel);
}


// Load Remote Script
function loadRemoteScript(url) {
  var xhr = new XMLHttpRequest();
  xhr.open('GET', url, true);
  xhr.responseType = 'text';
  xhr.onload = function(e) {
    if (this.status == 200 || this.status == 304) {
      var response = this.response;
      // var downloadedFile = createTempFolder() + name + '.js';
      // window.cep.fs.writeFile(downloadedFile, response);
      csInterface.evalScript("$.runScriptFromInput("+$.stringify(response)+")");
    }
  };
  xhr.send();
};

$('#load-script').on('click', function(e){
  var url = $.trim($('#script-url').val());
  if(url.length > 0){
    loadRemoteScript(url);
  }
});
// Loads / executes a jsx file
function loadJSXFile(pPath, callback) {
  var scriptPath = csInterface.getSystemPath(SystemPath.EXTENSION) + pPath;
  try {
    csInterface.evalScript('$._ext.evalFile(' + $.stringify(scriptPath) + ')', function(result){
      if(result == EvalScript_ErrMessage){
        setBootStatus('Could not load JSX helper:<br>' + scriptPath, true);
        return;
      }
      if(callback){
        callback(result);
      }
    });
  }catch(e){
    setBootStatus('Could not request JSX helper:<br>' + e, true);
  }
}

// add message to panel output
function appendMessage(str){
  var m = 'Last Operation:';
  if(debugPanel){
    $("#output").html(m + "<br>" + str);
  }
}

// set script folder paths
function selectScriptFolderPath(){
  csInterface.evalScript("$.selectFolderPath()");
}
function setScriptFolderPath(folderPath){
  csInterface.evalScript("$.setFolderPath("+$.stringify(folderPath)+")");
}
function listScriptFolderPath(){
  csInterface.evalScript("$.listFolderScripts()");
}

$('#set-folder').on('click', selectScriptFolderPath);

function init() {
  setBootStatus('Loading Scripts Panel...');
  csInterface.addEventListener("List Folder Scripts", function(e) {
    var data = parseCEPData(e.data);
    var dataType = typeof(data);
    var str = '';
    if(data && dataType == "object"){
      if(data.type == 'listFolderScripts'){
        addScripts(data);
        str = JSON.stringify(data);
      }else if(data.type == 'selectFolderPath'){
        if(data.folderPath){
          storeFolderPath(data.folderPath);
        }
      }
    }else {
      str = data;
    }
    appendMessage(str)
  });

  function parseCEPData(data){
    if(typeof(data) == "string"){
      try {
        return JSON.parse(data);
      }catch(e){
        return data;
      }
    }
    return data;
  }

  var folderCount = 0;
  var spacer = '&nbsp;&nbsp;&nbsp;&nbsp;'
  function addScripts(data){
    folderCount = 0;
    if(data.folderPath){
      $('#folder-path').text(data.folderPath);
      storeFolderPath(data.folderPath);
    }

    if(data.folderObjects && _.size(data.folderObjects) > 0) {
      var foHTML = addFolderScripts(data.folderObjects);
      $("#linked-scripts2").html('<ul>' + foHTML + '</ul>');
      setBootStatus('');
    }else {
      $("#linked-scripts2").html('<div class="empty-scripts">No .js or .jsx scripts found. Click Set to choose a scripts folder.</div>');
      setBootStatus('');
    }

    $('.linked-scripts').off('click', '.file-name');
    $('.linked-scripts').on('click', '.file-name', function(e){
      var fname = $(this).attr('data-fileName');
      var parents = $(this).parents('.folder-group');
      var fPath = '';
      if(parents.length > 1){
        var p = _.map(parents, function(parent) {
          var folderName = parent.dataset ? parent.dataset.folderName : null;
          return folderName || $(parent).attr('data-folderName');
        });
        p.reverse().shift();
        fPath = p.join('/') + '/';
      }

      csInterface.evalScript("$.runScriptFromFile("+$.stringify(fPath+fname)+")");
      return false;
    });
  }


  function addFolderScripts(folderObjects) {
    var fileSpacer = Array(folderCount).join(spacer);
    var foHTML = '';
    _.each(folderObjects, function(fob, fobName){
      folderCount ++;
      foHTML += '<li class="folder-group" data-folderName="'+fobName+'">';
      foHTML +=   '<input id="folder' + folderCount + '" type="checkbox" class="toggle-folder" checked />';
      foHTML +=   '<label for="folder' + folderCount + '">&nbsp;&nbsp;' + fileSpacer + '<span class="folder-name">' + fobName + '</span></label>'
      foHTML +=   '<ul class="file-list">';
      if(fob.files && fob.files.length > 0){
        _.each(fob.files, function(fobFile){
          foHTML +=  '<li class="file-name" data-fileName="'+fobFile+'">&nbsp;&nbsp;' + spacer + fileSpacer + fobFile + '</li>';
        });
      }
      if(fob.folders && _.size(fob.folders) > 0){
        foHTML += addFolderScripts(fob.folders);
      }
      foHTML +=   '</ul>';
      foHTML += '</li>';
    });
    return foHTML;
  }

  $('#run-input').on('click', function(){
    runInput();
  });

  var runInputTimeout = 0;
  $('.section-editor textarea').off().on('keydown', function(e){
    if(e.keyCode == 13 && e.metaKey == true){
      clearTimeout(runInputTimeout);
      runInputTimeout = setTimeout(function(){
        runInput();
      }, 100);
    }
  });

  function runInput(){
    var scr = editor.getValue();
    csInterface.evalScript("$.runScriptFromInput("+$.stringify(scr)+")");
  }

  themeManager.init();
  loadJSXFile("/jsx/listFolderScripts.jsx", getLocalSettings);
}

jQuery.extend({
  stringify : function stringify(obj) {
    if ("JSON" in window) {
      return JSON.stringify(obj);
    }
    var t = typeof (obj);
    if (t != "object" || obj === null) {
      // simple data type
      if (t == "string") obj = '"' + obj + '"';
      return String(obj);
    } else {
      // recurse array or object
      var n, v, json = [], arr = (obj && obj.constructor == Array);

      for (n in obj) {
        v = obj[n];
        t = typeof(v);
        if (obj.hasOwnProperty(n)) {
          if (t == "string") v = '"' + v + '"'; else if (t == "object" && v !== null) v = jQuery.stringify(v);
          json.push((arr ? "" : '"' + n + '":') + String(v));
        }
      }
      return (arr ? "[" : "{") + String(json) + (arr ? "]" : "}");
    }
  }
});


var editor = ace.edit("editor");
editor.setTheme("ace/theme/textmate");
editor.session.setMode("ace/mode/javascript");

function storeLocalSettings () {
    editor.resize();

    var toggled = {};
    _.each($('.toggle-input'), function(el){
        var id = el.id;
        if(el.checked == true){
            toggled[id] = true;
        }else {
            toggled[id] = false;
        }
    });
    localStorage.setItem (
      "com.majman.scriptsPanel.toggled",
      JSON.stringify(toggled)
    );
}
function storeFolderPath(folderPath){
  localStorage.setItem (
    "com.majman.scriptsPanel.folderPath",
    folderPath
  );
}
function getLocalSettings () {
  var toggled = localStorage.getItem("com.majman.scriptsPanel.toggled");
  if (toggled) {
    var toggledSettings = JSON.parse(toggled);
    _.each(toggledSettings, function(v, k){
        $('#'+k)[0].checked = v;
    });
  }
  var folderPath = localStorage.getItem("com.majman.scriptsPanel.folderPath");
  csInterface.evalScript("$.setAppName("+$.stringify(appName)+")", function(){
    if(folderPath){
      setScriptFolderPath(folderPath);
    }else {
      listScriptFolderPath();
    }
  });
}

$('.toggle-input').on('change', storeLocalSettings);


init();
